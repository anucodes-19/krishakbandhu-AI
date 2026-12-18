import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  encodeSession,
  getActiveSession,
  sanitizeFarmerId,
} from "@/lib/auth";
import { getDemoPresetById } from "@/lib/demo-farmers";
import { isGeniffyConfigured } from "@/lib/geniffy";
import { isGeminiConfigured } from "@/lib/ai";

const createSessionSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("demo"),
    farmerId: z.string().min(1).max(60),
  }),
  z.object({
    mode: z.literal("custom"),
    name: z.string().min(1).max(80),
    village: z.string().max(100).optional(),
    districtId: z.string().min(1).max(50),
    crop: z.string().max(80).optional(),
    plotName: z.string().max(80).optional(),
  }),
]);

export async function GET() {
  const session = await getActiveSession();
  return NextResponse.json({
    session,
    config: {
      geniffyConfigured: isGeniffyConfigured(),
      geminiConfigured: isGeminiConfigured(),
      weatherSource: "open-meteo" as const,
    },
  });
}

export async function POST(req: Request) {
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
    } else {
      const slug = sanitizeFarmerId(
        `${parsed.data.name}_${Date.now().toString(36).slice(-4)}`,
      );
      sessionData = {
        farmerId: slug,
        farmerName: parsed.data.name.trim(),
        districtId: parsed.data.districtId,
        isSyntheticDemo: false,
        issuedAt: Date.now(),
      };
    }

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      new URL(req.url).protocol === "https:";
    const res = NextResponse.json({ ok: true, session: sessionData });
    res.cookies.set(SESSION_COOKIE_NAME, encodeSession(sessionData), {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 14, // 14 days
    });
    return res;
  } catch {
    return NextResponse.json({ error: "সেশন তৈরি করা যায়নি।" }, { status: 500 });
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
