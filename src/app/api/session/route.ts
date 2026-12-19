import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  encodeSession,
  generateStableFarmerId,
  getActiveSession,
  getSessionSecretConfigError,
  isSessionSecretConfigured,
  sanitizeFarmerId,
} from "@/lib/auth";
import { getDemoPresetById } from "@/lib/demo-farmers";
import {
  isGeniffyConfigured,
  listRegisteredFarmers,
  readFarmerProfileFromGeniffy,
  saveProfileToGeniffy,
} from "@/lib/geniffy";
import { isGeminiConfigured } from "@/lib/ai";
import { getTodayIso } from "@/lib/dates";
import type { FarmerProfile } from "@/lib/types";

const createSessionSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("demo"),
    farmerId: z.string().min(1).max(60),
  }),
  z.object({
    mode: z.literal("existing"),
    farmerId: z.string().min(1).max(60),
  }),
  z.object({
    mode: z.literal("custom"),
    name: z.string().trim().min(1).max(100),
    village: z.string().trim().max(120).optional(),
    districtId: z.string().min(1).max(60),
    crop: z.string().trim().max(80).optional(),
    plotName: z.string().trim().max(100).optional(),
    plotSizeBigha: z.number().min(0.1).max(500).optional(),
    soilType: z.string().max(80).optional(),
    variety: z.string().trim().max(80).optional(),
    sowingDate: z.string().max(20).optional(),
    irrigationSource: z.string().trim().max(100).optional(),
    previousDamageSummary: z.string().trim().max(600).optional(),
  }),
]);

export async function GET() {
  const sessionSecretConfigured = isSessionSecretConfigured();
  const sessionSecretError = getSessionSecretConfigError();
  const geniffyConfigured = isGeniffyConfigured();
  const session = sessionSecretConfigured ? await getActiveSession() : null;
  const registry = geniffyConfigured
    ? await listRegisteredFarmers()
    : { farmers: [], error: undefined };

  return NextResponse.json({
    session,
    registeredFarmers: registry.farmers,
    registryError: registry.error,
    config: {
      geniffyConfigured,
      geminiConfigured: isGeminiConfigured(),
      sessionSecretConfigured,
      sessionSecretError,
      weatherSource: "open-meteo" as const,
    },
  });
}

export async function POST(req: Request) {
  const sessionSecretError = getSessionSecretConfigError();
  if (sessionSecretError) {
    return NextResponse.json(
      { error: sessionSecretError, code: "missing_session_secret" },
      { status: 503 },
    );
  }

  try {
    const body = await req.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "সঠিক কৃষকের তথ্য দিন।" },
        { status: 400 },
      );
    }

    let sessionData;
    let savedProfile: FarmerProfile | undefined;

    if (parsed.data.mode === "demo") {
      const preset = getDemoPresetById(parsed.data.farmerId);
      if (!preset) {
        return NextResponse.json(
          { error: "নমুনা কৃষক পাওয়া যায়নি।" },
          { status: 404 },
        );
      }
      sessionData = {
        farmerId: preset.profile.id,
        farmerName: preset.profile.name,
        districtId: preset.profile.districtId,
        isSyntheticDemo: true,
        issuedAt: Date.now(),
      };
    } else if (parsed.data.mode === "existing") {
      if (!isGeniffyConfigured()) {
        return NextResponse.json(
          { error: "Geniffy API key কনফিগার করা নেই।" },
          { status: 503 },
        );
      }

      const cleanId = sanitizeFarmerId(parsed.data.farmerId);
      const demoPreset = getDemoPresetById(cleanId);
      if (demoPreset) {
        sessionData = {
          farmerId: demoPreset.profile.id,
          farmerName: demoPreset.profile.name,
          districtId: demoPreset.profile.districtId,
          isSyntheticDemo: true,
          issuedAt: Date.now(),
        };
      } else {
        // Verify farmer actually exists in their own Geniffy space (or registry).
        const profile = await readFarmerProfileFromGeniffy(cleanId);
        const registry = await listRegisteredFarmers();
        const regEntry = registry.farmers.find((f) => f.farmerId === cleanId);

        if (!profile && !regEntry) {
          return NextResponse.json(
            {
              error:
                "এই কৃষক আইডির কোনো সংরক্ষিত প্রোফাইল Geniffy-তে পাওয়া যায়নি।",
            },
            { status: 404 },
          );
        }

        savedProfile = profile ?? undefined;
        sessionData = {
          farmerId: cleanId,
          farmerName: profile?.name ?? regEntry!.name,
          districtId: profile?.districtId ?? regEntry!.districtId,
          isSyntheticDemo: Boolean(profile?.isSyntheticDemo),
          issuedAt: Date.now(),
        };
      }
    } else {
      if (!isGeniffyConfigured()) {
        return NextResponse.json(
          {
            error:
              "Geniffy API key কনফিগার করা নেই — নতুন কৃষকের প্রোফাইল স্থায়ীভাবে সংরক্ষণ করা যাবে না।",
          },
          { status: 503 },
        );
      }

      const farmerId = generateStableFarmerId(parsed.data.name);
      const nowIso = new Date().toISOString();
      const profile: FarmerProfile = {
        id: farmerId,
        name: parsed.data.name,
        nameEn: parsed.data.name,
        districtId: parsed.data.districtId,
        village: parsed.data.village || "নতুন গ্রাম",
        plotName: parsed.data.plotName || "প্রধান জমি",
        plotSizeBigha: parsed.data.plotSizeBigha ?? 1,
        soilType: parsed.data.soilType || "এঁটেল দোআঁশ (Clay-loam)",
        crop: parsed.data.crop || "আমন ধান",
        variety: parsed.data.variety || "",
        sowingDate: parsed.data.sowingDate || getTodayIso(),
        irrigationSource: parsed.data.irrigationSource || "",
        previousDamageSummary: parsed.data.previousDamageSummary || "",
        isSyntheticDemo: false,
        updatedAt: nowIso,
      };

      // Must verify write succeeds in the farmer's own Geniffy space before creating session!
      await saveProfileToGeniffy(farmerId, profile);
      savedProfile = profile;

      sessionData = {
        farmerId,
        farmerName: profile.name,
        districtId: profile.districtId,
        isSyntheticDemo: false,
        issuedAt: Date.now(),
      };
    }

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      new URL(req.url).protocol === "https:";
    const res = NextResponse.json({
      ok: true,
      session: sessionData,
      profile: savedProfile,
    });
    res.cookies.set(SESSION_COOKIE_NAME, encodeSession(sessionData), {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 14, // 14 days
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `সেশন বা প্রোফাইল তৈরি করা যায়নি: ${message}` },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" ||
    new URL(req.url).protocol === "https:";
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  return res;
}
