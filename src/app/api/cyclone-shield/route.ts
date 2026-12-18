import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import {
  isGeniffyConfigured,
  loadFarmMemoryBundle,
  saveCycloneRecordToGeniffy,
} from "@/lib/geniffy";
import { fetchWeatherForDistrict } from "@/lib/weather";
import { buildCycloneChecklistPrompt } from "@/lib/prompts";
import { generateStructuredJson } from "@/lib/ai";
import type { CycloneDamageRecord } from "@/lib/types";

const recordSchema = z.object({
  action: z.literal("record"),
  eventName: z.string().min(1).max(100),
  date: z.string().min(8).max(20),
  crop: z.string().min(1).max(80),
  plot: z.string().min(1).max(100),
  damageSummary: z.string().min(3).max(800),
  damagePercent: z.number().min(0).max(100).optional(),
  reportedWindKmh: z.number().min(0).max(400).optional(),
  reportedRainMm: z.number().min(0).max(1500).optional(),
  recoveryNotes: z.string().max(400).optional(),
});

const checklistSchema = z.object({
  action: z.literal("checklist"),
});

interface ChecklistJson {
  summaryBn: string;
  items: Array<{
    taskBn: string;
    whenBn: string;
    priority: "high" | "medium" | "low";
    basedOnBn: string;
  }>;
}

export async function POST(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "প্রথমে কৃষক নির্বাচন করুন।" }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body?.action === "record") {
      if (!isGeniffyConfigured()) {
        return NextResponse.json(
          { error: "Geniffy API key কনফিগার করা নেই (.env.local-এ GENIFFY_API_KEY যোগ করুন)।" },
          { status: 503 },
        );
      }

      const parsed = recordSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "ক্ষতির তথ্য সঠিক নয়।" }, { status: 400 });
      }

      const record: CycloneDamageRecord = {
        id: `cyc_${Date.now().toString(36)}`,
        date: parsed.data.date,
        eventName: parsed.data.eventName,
        crop: parsed.data.crop,
        plot: parsed.data.plot,
        damageSummary: parsed.data.damageSummary,
        damagePercent: parsed.data.damagePercent,
        reportedWindKmh: parsed.data.reportedWindKmh,
        reportedRainMm: parsed.data.reportedRainMm,
        recoveryNotes: parsed.data.recoveryNotes,
        source: "farmer_reported",
      };

      const records = await saveCycloneRecordToGeniffy(session.farmerId, record);
      return NextResponse.json({ ok: true, record, records });
    }

    const parsedChecklist = checklistSchema.safeParse(body);
    if (!parsedChecklist.success) {
      return NextResponse.json({ error: "অবৈধ অনুরোধ।" }, { status: 400 });
    }

    const geniffyOk = isGeniffyConfigured();
    // Single Geniffy briefing() call inside loadFarmMemoryBundle() using cyclone cue.
    const [bundle, weather] = await Promise.all([
      geniffyOk
        ? loadFarmMemoryBundle(session.farmerId, {
            briefingCue:
              "cyclone damage history, flooding, salinity, drainage, plot vulnerability",
            budgetChars: 3500,
          })
        : Promise.resolve(null),
      fetchWeatherForDistrict(session.districtId).catch(() => null),
    ]);

    const briefingText = bundle?.briefingText ?? "";
    const briefingUnavailable = geniffyOk
      ? Boolean(bundle?.briefingUnavailable)
      : true;

    const aiRes = await generateStructuredJson<ChecklistJson>({
      systemPrompt: buildCycloneChecklistPrompt({
        farmer: bundle?.profile ?? null,
        cycloneRecords: bundle?.cycloneRecords ?? [],
        briefingText,
        briefingUnavailable,
        weather,
      }),
      userMessage:
        "Generate a concise personalized Bengali Cyclone Memory Shield preparation checklist grounded strictly in my history and verified Open-Meteo weather.",
    });

    if (!aiRes.ok) {
      return NextResponse.json(
        { error: aiRes.error, code: aiRes.code, briefingUnavailable },
        { status: aiRes.code === "missing_key" ? 503 : 502 },
      );
    }

    const items = (aiRes.data.items ?? []).map((item, idx) => ({
      ...item,
      id: `chk_${idx}_${Date.now().toString(36)}`,
    }));

    return NextResponse.json({
      ok: true,
      summaryBn: aiRes.data.summaryBn,
      items,
      briefingUsed: briefingText,
      briefingUnavailable,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `চক্রবাত কবচ ত্রুটি: ${message}` },
      { status: 500 },
    );
  }
}
