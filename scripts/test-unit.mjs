/**
 * Unit tests for weather cyclone thresholds (no fake live warnings in production)
 * and Gemini transient retry semantics.
 *
 * Usage: npm run test:unit
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Allow Node's native TS loader to resolve extensionless relative imports in src/lib/*.ts
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") {
      return nextResolve("next/headers.js", context);
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !/\.[a-z0-9]+$/i.test(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, `${specifier}.ts`);
      if (fs.existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  CYCLONE_WIND_GUST_THRESHOLD_KMH,
  CYCLONE_WIND_SPEED_THRESHOLD_KMH,
  evaluateWeatherRisks,
} = await import("../src/lib/weather.ts");

const { generateStructuredJson, isTransientGeminiError } = await import(
  "../src/lib/ai.ts"
);

const { fetchBriefingResult, loadFarmMemoryBundle } = await import(
  "../src/lib/geniffy.ts"
);

const {
  decodeSession,
  encodeSession,
  generateStableFarmerId,
  getSessionSecretConfigError,
  isSessionSecretConfigured,
} = await import("../src/lib/auth.ts");

const {
  MAX_VISION_IMAGE_BYTES,
  ORIGINAL_PHOTO_UNAVAILABLE_BN,
  detectImageMimeFromBytes,
  normalizeVisionAnalysis,
  validateVisionUpload,
} = await import("../src/lib/vision.ts");

test("cyclone thresholds remain 62 km/h gust and 45 km/h sustained wind", () => {
  assert.equal(CYCLONE_WIND_GUST_THRESHOLD_KMH, 62);
  assert.equal(CYCLONE_WIND_SPEED_THRESHOLD_KMH, 45);
});

test("calm weather triggers no cyclone warning", () => {
  const result = evaluateWeatherRisks({
    maxGust3d: 18,
    maxWind3d: 10,
    totalRain3d: 0,
    maxRainDay: 0,
    maxTemp3d: 26,
    humidity: 60,
  });
  assert.equal(result.hasLiveCycloneWarning, false);
  assert.equal(result.riskLevel, "none");
  assert.equal(result.riskFlags.length, 0);
  assert.match(result.cycloneStatusBn, /সতর্কতা নেই/);
});

test("gust 61 km/h with wind 44 km/h stays below cyclone warning threshold (moderate watch only)", () => {
  const result = evaluateWeatherRisks({
    maxGust3d: 61,
    maxWind3d: 44,
    totalRain3d: 0,
    maxRainDay: 0,
    maxTemp3d: 28,
    humidity: 65,
  });
  assert.equal(result.hasLiveCycloneWarning, false);
  assert.equal(result.riskLevel, "watch");
  assert.ok(result.riskFlags.some((f) => f.id === "moderate-wind"));
  assert.ok(!result.riskFlags.some((f) => f.id === "strong-wind-storm"));
});

test("gust at exact 62 km/h triggers high cyclone wind warning", () => {
  const result = evaluateWeatherRisks({
    maxGust3d: 62,
    maxWind3d: 30,
    totalRain3d: 0,
    maxRainDay: 0,
    maxTemp3d: 28,
    humidity: 65,
  });
  assert.equal(result.hasLiveCycloneWarning, true);
  assert.equal(result.riskLevel, "high");
  assert.ok(result.riskFlags.some((f) => f.id === "strong-wind-storm"));
  assert.match(result.cycloneStatusBn, /তীব্র ঝোড়ো হাওয়া/);
});

test("sustained wind at exact 45 km/h triggers high cyclone wind warning even if gust < 62", () => {
  const result = evaluateWeatherRisks({
    maxGust3d: 50,
    maxWind3d: 45,
    totalRain3d: 0,
    maxRainDay: 0,
    maxTemp3d: 28,
    humidity: 65,
  });
  assert.equal(result.hasLiveCycloneWarning, true);
  assert.equal(result.riskLevel, "high");
  assert.ok(result.riskFlags.some((f) => f.id === "strong-wind-storm"));
});

test("heavy rain threshold escalates risk level cleanly without fabricating cyclone warning", () => {
  const result = evaluateWeatherRisks({
    maxGust3d: 22,
    maxWind3d: 12,
    totalRain3d: 75,
    maxRainDay: 40,
    maxTemp3d: 29,
    humidity: 90,
  });
  assert.equal(result.hasLiveCycloneWarning, false);
  assert.equal(result.riskLevel, "advisory");
  assert.ok(result.riskFlags.some((f) => f.id === "heavy-rain"));
  assert.ok(result.riskFlags.some((f) => f.id === "high-humidity"));
});

test("isTransientGeminiError retries only HTTP 503 / 429 and skips permanent errors", () => {
  assert.equal(isTransientGeminiError({ status: 503, message: "high demand" }), true);
  assert.equal(isTransientGeminiError({ status: 429, message: "rate limited" }), true);
  assert.equal(
    isTransientGeminiError(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}')),
    true,
  );
  assert.equal(
    isTransientGeminiError(new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}')),
    true,
  );

  assert.equal(isTransientGeminiError({ status: 400, message: "invalid argument" }), false);
  assert.equal(isTransientGeminiError({ status: 401, message: "unauthorized" }), false);
  assert.equal(isTransientGeminiError({ status: 403, message: "forbidden" }), false);
  assert.equal(isTransientGeminiError({ status: 404, message: "model not found" }), false);
  assert.equal(isTransientGeminiError(new Error("Invalid JSON syntax")), false);
});

test("missing GEMINI_API_KEY fails immediately with 0 attempts (no retries on permanent config error)", async () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    process.env.GEMINI_API_KEY = "";
    const res = await generateStructuredJson({
      systemPrompt: "sys",
      userMessage: "hi",
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "missing_key");
    assert.equal(res.attempts, 0);
  } finally {
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
  }
});

test("fetchBriefingResult reports unavailable=true when GENIFFY_API_KEY is missing (never silent empty)", async () => {
  const prev = process.env.GENIFFY_API_KEY;
  try {
    process.env.GENIFFY_API_KEY = "";
    const res = await fetchBriefingResult("synthetic_unit_test_farmer");
    assert.equal(res.text, "");
    assert.equal(res.unavailable, true);
  } finally {
    if (prev === undefined) delete process.env.GENIFFY_API_KEY;
    else process.env.GENIFFY_API_KEY = prev;
  }
});

test("validateVisionUpload accepts valid PNG, JPEG, and WEBP magic bytes and returns opaque non-public ref", () => {
  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
    "base64",
  );
  const pngRes = validateVisionUpload({
    bytes: pngBytes,
    declaredMimeType: "image/png",
    scanId: "mv_test_png",
  });
  assert.equal(pngRes.ok, true);
  if (pngRes.ok) {
    assert.equal(pngRes.mimeType, "image/png");
    assert.match(pngRes.imageRef, /^mv_ref:mv_test_png:[0-9a-f]{12}$/);
    assert.equal(pngRes.sha256.length, 64);
  }

  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  assert.equal(detectImageMimeFromBytes(jpegBytes), "image/jpeg");

  const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(detectImageMimeFromBytes(webpBytes), "image/webp");
});

test("validateVisionUpload rejects empty, oversized, unsupported MIME, and spoofed files", () => {
  const emptyRes = validateVisionUpload({
    bytes: new Uint8Array([]),
    declaredMimeType: "image/png",
    scanId: "mv_empty",
  });
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.code, "empty");

  const hugeBytes = new Uint8Array(MAX_VISION_IMAGE_BYTES + 1);
  hugeBytes[0] = 0xff;
  hugeBytes[1] = 0xd8;
  hugeBytes[2] = 0xff;
  const bigRes = validateVisionUpload({
    bytes: hugeBytes,
    declaredMimeType: "image/jpeg",
    scanId: "mv_big",
  });
  assert.equal(bigRes.ok, false);
  if (!bigRes.ok) assert.equal(bigRes.code, "too_large");

  const gifRes = validateVisionUpload({
    bytes: new Uint8Array(16),
    declaredMimeType: "image/gif",
    scanId: "mv_gif",
  });
  assert.equal(gifRes.ok, false);
  if (!gifRes.ok) assert.equal(gifRes.code, "unsupported_type");

  const spoofedBytes = new Uint8Array(Buffer.from("not actually a real image file!"));
  const spoofRes = validateVisionUpload({
    bytes: spoofedBytes,
    declaredMimeType: "image/jpeg",
    scanId: "mv_spoof",
  });
  assert.equal(spoofRes.ok, false);
  if (!spoofRes.ok) assert.equal(spoofRes.code, "invalid_signature");
});

test("normalizeVisionAnalysis enforces safety guardrails on poor-quality images", () => {
  const normalized = normalizeVisionAnalysis({
    scanId: "mv_poor_test",
    raw: {
      imageQuality: "poor",
      confidence: "high", // model mistake — must be capped to low
      suspectedCausesBn: ["কোনো রোগ হতে পারে"], // must be stripped on poor image
      visibleObservationsBn: [],
      followUpQuestionsBn: [],
    },
  });
  assert.equal(normalized.imageQuality, "poor");
  assert.equal(normalized.isHealthyClaimAllowed, false);
  assert.equal(normalized.confidence, "low");
  assert.equal(normalized.suspectedCausesBn.length, 0);
  assert.ok(normalized.followUpQuestionsBn.length >= 1);
});

test("normalizeVisionAnalysis attaches original-photo-unavailable disclosure on follow-up comparisons", () => {
  const normalized = normalizeVisionAnalysis({
    scanId: "mv_cmp_test",
    raw: {
      imageQuality: "good",
      confidence: "medium",
      visibleObservationsBn: ["পাতার ডগায় হালকা হলদে ভাব"],
      comparison: {
        visualChangesBn: "আগের তুলনায় দাগ কিছুটা কম দেখাচ্ছে।",
        statusAssessment: "possible_improvement",
        statusNoteBn: "নিশ্চিত উন্নতির জন্য মাঠে পরীক্ষা করুন।",
      },
    },
    previousRecord: { id: "mv_prev_1", date: "2026-12-10" },
  });
  assert.ok(normalized.comparison);
  assert.equal(normalized.comparison.originalPhotoAvailable, false);
  assert.equal(normalized.comparison.disclosureBn, ORIGINAL_PHOTO_UNAVAILABLE_BN);
  assert.equal(normalized.comparison.previousScanId, "mv_prev_1");
  assert.equal(normalized.comparison.statusAssessment, "possible_improvement");
});

test("generateStableFarmerId keeps Bengali names unique without collapsing to 4-char random IDs", () => {
  const idA = generateStableFarmerId("অনিতা রায়");
  const idB = generateStableFarmerId("অনিতা রায়");
  assert.match(idA, /^farmer_[a-z0-9]{12}$/);
  assert.match(idB, /^farmer_[a-z0-9]{12}$/);
  assert.notEqual(idA, idB);

  const asciiId = generateStableFarmerId("Anurag Bose", "abc123def4567890");
  assert.equal(asciiId, "anurag_bose_abc123def456");
});

test("session auth rejects missing, placeholder, and short SESSION_SECRET without fallback", () => {
  const prev = process.env.SESSION_SECRET;
  const sampleSession = {
    farmerId: "farmer_test_01",
    farmerName: "অনিতা রায়",
    districtId: "south-24-parganas",
    isSyntheticDemo: false,
    issuedAt: Date.now(),
  };

  try {
    delete process.env.SESSION_SECRET;
    assert.equal(isSessionSecretConfigured(), false);
    assert.ok(getSessionSecretConfigError());
    assert.throws(() => encodeSession(sampleSession), /SESSION_SECRET_INVALID/);

    process.env.SESSION_SECRET = "replace_with_a_long_random_secret";
    assert.equal(isSessionSecretConfigured(), false);
    assert.throws(() => encodeSession(sampleSession), /SESSION_SECRET_INVALID/);

    process.env.SESSION_SECRET = "too-short-secret";
    assert.equal(isSessionSecretConfigured(), false);
    assert.throws(() => encodeSession(sampleSession), /SESSION_SECRET_INVALID/);

    process.env.SESSION_SECRET = "a".repeat(48);
    assert.equal(isSessionSecretConfigured(), true);
    assert.equal(getSessionSecretConfigError(), null);
    const token = encodeSession(sampleSession);
    const decoded = decodeSession(token);
    assert.ok(decoded);
    assert.equal(decoded.farmerId, sampleSession.farmerId);
    assert.equal(decoded.farmerName, "অনিতা রায়");
  } finally {
    if (prev === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prev;
  }
});

test("loadFarmMemoryBundle returns not_configured and listUnavailable when GENIFFY_API_KEY is empty", async () => {
  const prev = process.env.GENIFFY_API_KEY;
  try {
    process.env.GENIFFY_API_KEY = "";
    const bundle = await loadFarmMemoryBundle("synthetic_unconfigured_test");
    assert.equal(bundle.geniffyConfigured, false);
    assert.equal(bundle.connectionStatus, "not_configured");
    assert.equal(bundle.listUnavailable, true);
    assert.equal(bundle.briefingUnavailable, true);
  } finally {
    if (prev === undefined) delete process.env.GENIFFY_API_KEY;
    else process.env.GENIFFY_API_KEY = prev;
  }
});
