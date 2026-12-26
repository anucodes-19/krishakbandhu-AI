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

const {
  buildAskMatiProvidedHistory,
  buildMatiVisionSystemPrompt,
  doesPlotMatch,
  prioritizeVisionHistory,
} = await import("../src/lib/prompts.ts");

const {
  UI_COPY,
  getSpeechLocale,
  mapSpeechError,
  mergeRecognizedTranscript,
  normalizeUiLanguage,
} = await import("../src/lib/i18n.ts");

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

test("doesPlotMatch performs strict normalized matching and rejects blanks", () => {
  assert.equal(doesPlotMatch("পূর্ব পাড়ার জমি", " পূর্ব পাড়ার   জমি "), true);
  assert.equal(doesPlotMatch("East Low Plot", "east low plot"), true);
  assert.equal(doesPlotMatch("পূর্ব পাড়ার জমি", "পশ্চিম জমি"), false);
  assert.equal(doesPlotMatch("", ""), false);
  assert.equal(doesPlotMatch("   ", "পূর্ব পাড়ার জমি"), false);
});

test("prioritizeVisionHistory prioritizes matching plot and keeps diary entries separate", () => {
  const result = prioritizeVisionHistory({
    selectedPlot: "পূর্ব পাড়ার জমি",
    symptoms: [
      {
        id: "s_other",
        date: "2026-12-20",
        crop: "ধান",
        plot: "পশ্চিম পাড়ার জমি",
        symptom: "পাতা কোঁকড়ানো",
        severity: "low",
        reportedTreatment: "",
        followUpDate: "2026-12-24",
        status: "open",
        source: "farmer_reported",
      },
      {
        id: "s_match_old",
        date: "2026-12-01",
        crop: "আমন ধান",
        plot: "পূর্ব পাড়ার জমি",
        symptom: "হালকা হলদে ডগা",
        severity: "moderate",
        reportedTreatment: "শুধু জল সেচ",
        followUpDate: "2026-12-05",
        status: "improved",
        source: "farmer_reported",
      },
      {
        id: "s_match_new",
        date: "2026-12-18",
        crop: "আমন ধান",
        plot: "  পূর্ব পাড়ার   জমি ",
        symptom: "বাদামি দাগ",
        severity: "moderate",
        reportedTreatment: "",
        followUpDate: "2026-12-22",
        status: "open",
        source: "synthetic_demo",
      },
    ],
    cycloneRecords: [
      {
        id: "c_other",
        date: "2023-05-10",
        eventName: "অন্য ঝড়",
        crop: "সবজি",
        plot: "উত্তরের জমি",
        damageSummary: "হালকা ক্ষতি",
        source: "farmer_reported",
      },
      {
        id: "c_match",
        date: "2024-05-26",
        eventName: "রেমাল",
        crop: "ধান",
        plot: "পূর্ব পাড়ার জমি",
        damageSummary: "জল জমেছিল",
        source: "synthetic_demo",
      },
    ],
    diaryEntries: [
      {
        id: "d_old",
        date: "2026-07-12",
        type: "sowing",
        title: "বীজ রোপণ",
        details: "রোপণ সম্পন্ন",
        source: "synthetic_demo",
      },
      {
        id: "d_new",
        date: "2026-12-10",
        type: "irrigation",
        title: "হালকা সেচ",
        details: "সকালে সেচ দেওয়া হয়েছে",
        source: "farmer_reported",
      },
    ],
  });

  assert.deepEqual(
    result.matchingSymptoms.map((s) => s.id),
    ["s_match_new", "s_match_old"],
  );
  assert.deepEqual(
    result.otherSymptoms.map((s) => s.id),
    ["s_other"],
  );
  assert.deepEqual(
    result.matchingCyclones.map((c) => c.id),
    ["c_match"],
  );
  assert.deepEqual(
    result.otherCyclones.map((c) => c.id),
    ["c_other"],
  );
  assert.deepEqual(
    result.diaryEntries.map((d) => d.id),
    ["d_new", "d_old"],
  );
});

test("buildMatiVisionSystemPrompt includes structured symptoms, cyclones, diary, and keeps non-matching plots separate", () => {
  const prompt = buildMatiVisionSystemPrompt({
    farmer: null,
    crop: "আমন ধান",
    plot: "পূর্ব পাড়ার জমি",
    farmerNote: "পাতা হলদে",
    briefingText: "",
    briefingUnavailable: true,
    weather: null,
    symptoms: [
      {
        id: "s1",
        date: "2026-12-18",
        crop: "আমন ধান",
        plot: "পূর্ব পাড়ার জমি",
        symptom: "পাতায় বাদামি দাগ",
        severity: "moderate",
        reportedTreatment: "",
        followUpDate: "2026-12-22",
        status: "open",
        source: "farmer_reported",
      },
      {
        id: "s2",
        date: "2026-12-19",
        crop: "আলু",
        plot: "উত্তরের উঁচু জমি",
        symptom: "শুকনো ভাব",
        severity: "low",
        reportedTreatment: "",
        followUpDate: "2026-12-25",
        status: "open",
        source: "farmer_reported",
      },
    ],
    cycloneRecords: [
      {
        id: "c1",
        date: "2024-05-26",
        eventName: "রেমাল",
        crop: "ধান",
        plot: "পূর্ব পাড়ার জমি",
        damageSummary: "জল জমে ৩৫% ধান হেলে পড়েছিল",
        damagePercent: 35,
        source: "synthetic_demo",
      },
    ],
    diaryEntries: [
      {
        id: "d1",
        date: "2026-12-10",
        type: "observation",
        title: "আল মেরামত",
        details: "নিকাশের নালা পরিষ্কার",
        source: "farmer_reported",
      },
    ],
  });

  assert.match(prompt, /Geniffy briefing temporarily unavailable/);
  assert.match(prompt, /STRUCTURED CROP SYMPTOM RECORDS/);
  assert.match(prompt, /MATCHING SELECTED PLOT \("পূর্ব পাড়ার জমি"\)[\s\S]*পাতায় বাদামি দাগ/);
  assert.match(prompt, /Reported treatment: none reported/);
  assert.match(prompt, /OTHER PLOTS \/ PLOT NOT MATCHING[\s\S]*উত্তরের উঁচু জমি[\s\S]*শুকনো ভাব/);
  assert.match(prompt, /STRUCTURED CYCLONE DAMAGE RECORDS[\s\S]*রেমাল[\s\S]*SYNTHETIC DEMO HISTORY/);
  assert.match(prompt, /FARM DIARY ENTRIES[\s\S]*NO plot field stored[\s\S]*আল মেরামত/);
  assert.match(prompt, /Do NOT attribute records from other plots or plot-less diary entries/);
});

test("i18n defaults to Bengali and maps speech locales cleanly", () => {
  assert.equal(normalizeUiLanguage(undefined), "bn");
  assert.equal(normalizeUiLanguage(null), "bn");
  assert.equal(normalizeUiLanguage("fr"), "bn");
  assert.equal(normalizeUiLanguage("en"), "en");
  assert.equal(getSpeechLocale("bn"), "bn-IN");
  assert.equal(getSpeechLocale("en"), "en-IN");
});

test("mergeRecognizedTranscript preserves existing typed text", () => {
  assert.equal(mergeRecognizedTranscript("", "আজ বৃষ্টি হবে?"), "আজ বৃষ্টি হবে?");
  assert.equal(
    mergeRecognizedTranscript("আমন ধানের", " পাতায় দাগ হয়েছে "),
    "আমন ধানের পাতায় দাগ হয়েছে",
  );
  assert.equal(mergeRecognizedTranscript("existing text", "   "), "existing text");
});

test("mapSpeechError returns localized messages and UI_COPY keeps matching bn/en keys and 4 help steps", () => {
  assert.match(mapSpeechError("not-allowed", "en"), /permission/i);
  assert.match(mapSpeechError("not-allowed", "bn"), /অনুমতি/);
  assert.match(mapSpeechError("unsupported", "en"), /not supported/i);
  assert.match(mapSpeechError("unsupported", "bn"), /সমর্থিত নয়/);

  assert.deepEqual(
    Object.keys(UI_COPY.bn).sort(),
    Object.keys(UI_COPY.en).sort(),
  );
  assert.deepEqual(
    UI_COPY.bn.howToSteps.map((s) => s.href),
    ["/my-farm", "/ask-mati", "/mati-vision", "/memory-centre"],
  );
  assert.deepEqual(
    UI_COPY.en.howToSteps.map((s) => s.href),
    ["/my-farm", "/ask-mati", "/mati-vision", "/memory-centre"],
  );
});

test("buildAskMatiProvidedHistory preserves supplied records without inventing farmer/plot/dates", () => {
  const empty = buildAskMatiProvidedHistory({
    farmerId: "farmer_01",
    farmer: null,
    geniffyConfigured: true,
    briefingText: "",
    briefingUnavailable: false,
    listUnavailable: false,
    retrievalError: null,
    openSymptoms: [],
    cycloneHistory: [],
  });
  assert.equal(empty.farmerId, "farmer_01");
  assert.equal(empty.farmerName, null);
  assert.equal(empty.plotName, null);
  assert.equal(empty.retrievalError, null);
  assert.equal(empty.openSymptoms.length, 0);
  assert.equal(empty.cycloneRecords.length, 0);

  const failedWithRecords = buildAskMatiProvidedHistory({
    farmerId: "rahim_kakdwip",
    farmer: {
      id: "rahim_kakdwip",
      name: "রহিম মণ্ডল",
      nameEn: "Rahim Mandal",
      districtId: "south-24-parganas",
      village: "সুর্যনগর",
      plotName: "পূর্ব পাড়ার নিচু জমি",
      plotSizeBigha: 2.5,
      soilType: "এঁটেল দোআঁশ",
      crop: "আমন ধান",
      variety: "স্বর্ণ সাব-১",
      sowingDate: "2026-07-12",
      irrigationSource: "পুকুর",
      previousDamageSummary: "",
      isSyntheticDemo: true,
      updatedAt: "2026-12-18T10:00:00Z",
    },
    geniffyConfigured: true,
    briefingText: "",
    briefingUnavailable: true,
    listUnavailable: false,
    retrievalError: "briefing unavailable",
    openSymptoms: [
      {
        id: "sym1",
        date: "2026-12-08",
        crop: "আমন ধান",
        plot: "পূর্ব পাড়ার নিচু জমি",
        symptom: "পাতায় দাগ",
        severity: "moderate",
        reportedTreatment: "",
        followUpDate: "2026-12-20",
        status: "open",
        source: "synthetic_demo",
      },
    ],
    cycloneHistory: [],
  });
  assert.equal(failedWithRecords.farmerName, "রহিম মণ্ডল");
  assert.equal(failedWithRecords.plotName, "পূর্ব পাড়ার নিচু জমি");
  assert.equal(failedWithRecords.briefingUnavailable, true);
  assert.equal(failedWithRecords.retrievalError, "briefing unavailable");
  assert.equal(failedWithRecords.openSymptoms.length, 1);
  assert.equal(failedWithRecords.openSymptoms[0].source, "synthetic_demo");
  assert.equal(failedWithRecords.openSymptoms[0].date, "2026-12-08");
});
