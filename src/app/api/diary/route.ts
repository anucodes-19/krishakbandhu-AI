import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import { isGeniffyConfigured, saveDiaryEntryToGeniffy } from "@/lib/geniffy";
import type { DiaryEntry } from "@/lib/types";

const diarySchema = z.object({
  date: z.string().min(8).max(20),
  type: z.enum([
    "sowing",
    "irrigation",
    "fertilizer",
    "spray",
    "observation",
    "damage",
    "recovery",
    "harvest",
  ]),
  title: z.string().min(1).max(120),
  details: z.string().min(2).max(1000),
  inputUsed: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }
  if (!isGeniffyConfigured()) {
    return NextResponse.json(
      { error: "Geniffy API key কনফিগার করা নেই (.env.local-এ GENIFFY_API_KEY যোগ করুন)।" },
      { status: 503 },
    );
  }

  try {
    const body = await req.json();
    const parsed = diarySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ডায়েরির তথ্য সঠিক নয়।" }, { status: 400 });
    }

    const entry: DiaryEntry = {
      id: `diary_${Date.now().toString(36)}`,
      date: parsed.data.date,
      type: parsed.data.type,
      title: parsed.data.title,
      details: parsed.data.details,
      inputUsed: parsed.data.inputUsed || undefined,
      source: "farmer_reported",
    };

    const entries = await saveDiaryEntryToGeniffy(session.farmerId, entry);
    return NextResponse.json({ ok: true, entry, entries });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `ডায়েরি সংরক্ষণ ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}
