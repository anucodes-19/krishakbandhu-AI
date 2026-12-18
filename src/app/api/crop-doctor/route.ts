import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import {
  fetchBriefingResult,
  isGeniffyConfigured,
  saveSymptomRecordToGeniffy,
  updateSymptomOutcomeInGeniffy,
} from "@/lib/geniffy";
import { fetchWeatherForDistrict } from "@/lib/weather";
import { buildCropDoctorAdvicePrompt } from "@/lib/prompts";
import { generateStructuredJson, isGeminiConfigured } from "@/lib/ai";
import { getTodayIso } from "@/lib/dates";
import type { CropSymptomRecord } from "@/lib/types";

const createSymptomSchema = z.object({
  date: z.string().min(8).max(20),
  crop: z.string().min(1).max(80),
  plot: z.string().min(1).max(100),
  symptom: z.string().min(3).max(1000),
  severity: z.enum(["low", "moderate", "high"]),
  reportedTreatment: z.string().max(400).default(""),
  followUpDate: z.string().min(8).max(20),
});

const updateOutcomeSchema = z.object({
  symptomId: z.string().min(1).max(100),
  crop: z.string().min(1).max(80),
  plot: z.string().min(1).max(100),
  originalSymptom: z.string().min(1).max(1000),
  originalDate: z.string().min(8).max(20),
  reportedTreatment: z.string().max(400).default(""),
  outcome: z.enum(["improved", "same", "worsened"]),
  outcomeNotes: z.string().max(600).default(""),
});

interface DoctorAdviceJson {
  adviceBn: string;
  followUpDate: string;
  escalateToKvk: boolean;
}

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
    const parsed = createSymptomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ফসলের লক্ষণের সঠিক তথ্য দিন।" },
        { status: 400 },
      );
    }

    const record: CropSymptomRecord = {
      id: `sym_${Date.now().toString(36)}`,
      date: parsed.data.date,
      crop: parsed.data.crop,
      plot: parsed.data.plot,
      symptom: parsed.data.symptom,
      severity: parsed.data.severity,
      reportedTreatment: parsed.data.reportedTreatment,
      followUpDate: parsed.data.followUpDate,
      status: "open",
      source: "farmer_reported",
    };

    let adviceNote = "";
    let adviceError: string | undefined;
    let briefingUnavailable = false;
    if (isGeminiConfigured()) {
      const [briefingRes, weather] = await Promise.all([
        fetchBriefingResult(session.farmerId, parsed.data.symptom, 3000),
        fetchWeatherForDistrict(session.districtId).catch(() => null),
      ]);
      briefingUnavailable = briefingRes.unavailable;
      const aiRes = await generateStructuredJson<DoctorAdviceJson>({
        systemPrompt: buildCropDoctorAdvicePrompt({
          symptom: record,
          briefingText: briefingRes.text,
          briefingUnavailable: briefingRes.unavailable,
          weather,
        }),
        userMessage: `Provide safe non-chemical Bengali observation guidance for newly reported symptom: ${record.symptom}`,
      });
      if (aiRes.ok) {
        adviceNote = aiRes.data.adviceBn;
        record.adviceSummary = adviceNote;
      } else {
        adviceError = aiRes.error;
      }
    } else {
      adviceError =
        "Gemini API key কনফিগার করা হয়নি — তাই মাটির এআই পরামর্শ তৈরি করা যায়নি।";
    }

    await saveSymptomRecordToGeniffy(session.farmerId, record);

    return NextResponse.json({
      ok: true,
      record,
      adviceNote,
      adviceError,
      briefingUnavailable,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `লক্ষণ সংরক্ষণ ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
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
    const parsed = updateOutcomeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ফলাফলের তথ্য সঠিক নয়।" }, { status: 400 });
    }

    const today = getTodayIso();
    let adviceBn = "";
    let adviceError: string | undefined;
    let briefingUnavailable = false;
    let nextFollowUp: string | undefined;

    if (isGeminiConfigured()) {
      const [briefingRes, weather] = await Promise.all([
        fetchBriefingResult(
          session.farmerId,
          `${parsed.data.crop} ${parsed.data.originalSymptom} ${parsed.data.outcome}`,
          3000,
        ),
        fetchWeatherForDistrict(session.districtId).catch(() => null),
      ]);
      briefingUnavailable = briefingRes.unavailable;

      const mockView: CropSymptomRecord = {
        id: parsed.data.symptomId,
        date: parsed.data.originalDate,
        crop: parsed.data.crop,
        plot: parsed.data.plot,
        symptom: parsed.data.originalSymptom,
        severity: parsed.data.outcome === "worsened" ? "high" : "moderate",
        reportedTreatment: parsed.data.reportedTreatment,
        followUpDate: today,
        status: parsed.data.outcome,
        outcomeNotes: parsed.data.outcomeNotes,
        outcomeDate: today,
        source: "farmer_reported",
      };

      const aiRes = await generateStructuredJson<DoctorAdviceJson>({
        systemPrompt: buildCropDoctorAdvicePrompt({
          symptom: mockView,
          previousOutcomeNote: parsed.data.outcomeNotes,
          briefingText: briefingRes.text,
          briefingUnavailable: briefingRes.unavailable,
          weather,
        }),
        userMessage: `Farmer returned and reported crop outcome is ${parsed.data.outcome}. Note: ${parsed.data.outcomeNotes || "none"}. Give cautious Bengali next step without prescribing chemicals.`,
      });

      if (aiRes.ok) {
        adviceBn = aiRes.data.adviceBn;
        nextFollowUp = aiRes.data.followUpDate;
      } else {
        adviceError = aiRes.error;
      }
    } else {
      adviceError =
        "Gemini API key কনফিগার করা হয়নি — তাই মাটির এআই পরামর্শ তৈরি করা যায়নি।";
    }

    const updated = await updateSymptomOutcomeInGeniffy(session.farmerId, {
      symptomId: parsed.data.symptomId,
      outcome: parsed.data.outcome,
      outcomeNotes: parsed.data.outcomeNotes,
      outcomeDate: today,
      adviceSummary: adviceBn || undefined,
      followUpDate: nextFollowUp,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "আগের লক্ষণ রেকর্ড খুঁজে পাওয়া যায়নি।" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      updated,
      adviceBn,
      adviceError,
      briefingUnavailable,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `ফলাফল সংরক্ষণ ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}
