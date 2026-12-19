import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  encodeSession,
  getActiveSession,
  getSessionSecretConfigError,
} from "@/lib/auth";
import { isGeniffyConfigured, saveProfileToGeniffy } from "@/lib/geniffy";
import type { FarmerProfile } from "@/lib/types";

const profileSchema = z.object({
  name: z.string().min(1).max(100),
  village: z.string().max(120).default(""),
  districtId: z.string().min(1).max(60),
  plotName: z.string().min(1).max(100),
  plotSizeBigha: z.number().min(0.1).max(500).default(1),
  soilType: z.string().max(80).default("এঁটেল দোআঁশ (Clay-loam)"),
  crop: z.string().min(1).max(80),
  variety: z.string().max(80).default(""),
  sowingDate: z.string().max(20).default(""),
  irrigationSource: z.string().max(100).default(""),
  previousDamageSummary: z.string().max(600).default(""),
});

export async function POST(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }

  if (!isGeniffyConfigured()) {
    return NextResponse.json(
      {
        error:
          "Geniffy API key কনফিগার করা নেই। .env.local ফাইলে GENIFFY_API_KEY যোগ করুন।",
      },
      { status: 503 },
    );
  }

  const secretError = getSessionSecretConfigError();
  if (secretError) {
    return NextResponse.json(
      { error: secretError, code: "missing_session_secret" },
      { status: 503 },
    );
  }

  try {
    const body = await req.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ফর্মের তথ্য সঠিক নয় — নাম, জমি ও ফসল পূরণ করুন।" },
        { status: 400 },
      );
    }

    const profile: FarmerProfile = {
      id: session.farmerId,
      name: parsed.data.name,
      nameEn: parsed.data.name,
      districtId: parsed.data.districtId,
      village: parsed.data.village,
      plotName: parsed.data.plotName,
      plotSizeBigha: parsed.data.plotSizeBigha,
      soilType: parsed.data.soilType,
      crop: parsed.data.crop,
      variety: parsed.data.variety,
      sowingDate: parsed.data.sowingDate,
      irrigationSource: parsed.data.irrigationSource,
      previousDamageSummary: parsed.data.previousDamageSummary,
      isSyntheticDemo: session.isSyntheticDemo,
      updatedAt: new Date().toISOString(),
    };

    await saveProfileToGeniffy(session.farmerId, profile);

    const updatedSession = {
      ...session,
      farmerName: profile.name,
      districtId: profile.districtId,
    };

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      new URL(req.url).protocol === "https:";
    const res = NextResponse.json({ ok: true, profile });
    res.cookies.set(SESSION_COOKIE_NAME, encodeSession(updatedSession), {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Geniffy-তে সংরক্ষণ ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}
