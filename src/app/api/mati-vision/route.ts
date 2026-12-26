import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveSession } from "@/lib/auth";
import {
  deleteVisionScanFromGeniffy,
  isGeniffyConfigured,
  loadFarmMemoryBundle,
  saveVisionScanToGeniffy,
} from "@/lib/geniffy";
import { fetchWeatherForDistrict } from "@/lib/weather";
import {
  buildMatiVisionSystemPrompt,
  prioritizeVisionHistory,
} from "@/lib/prompts";
import { generateStructuredJson } from "@/lib/ai";
import { getTodayIso } from "@/lib/dates";
import {
  MAX_VISION_IMAGE_BYTES,
  normalizeVisionAnalysis,
  validateVisionUpload,
  type RawVisionModelOutput,
} from "@/lib/vision";
import type { CropVisionRecord, VisionRecalledContext } from "@/lib/types";

const deleteSchema = z.object({
  scanId: z.string().min(3).max(80),
});

export async function POST(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json(
      { error: "প্রথমে কৃষক নির্বাচন করুন।" },
      { status: 401 },
    );
  }

  try {
    const formData = await req.formData();
    const imageFile = formData.get("image");
    if (!(imageFile instanceof File)) {
      return NextResponse.json(
        { error: "অনুগ্রহ করে একটি ফসলের ছবি আপলোড করুন।" },
        { status: 400 },
      );
    }

    const cropInput = String(formData.get("crop") ?? "").trim().slice(0, 80);
    const plotInput = String(formData.get("plot") ?? "").trim().slice(0, 100);
    const farmerNote = String(formData.get("farmerNote") ?? "")
      .trim()
      .slice(0, 600);
    const compareToScanId = String(formData.get("compareToScanId") ?? "")
      .trim()
      .slice(0, 80);

    const scanId = `mv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    // Reject oversized uploads before buffering raw bytes into serverless memory.
    if (imageFile.size === 0) {
      return NextResponse.json(
        {
          error: "কোনো ছবি পাওয়া যায়নি। অনুগ্রহ করে একটি ফসলের ছবি বাছুন।",
          code: "empty",
        },
        { status: 400 },
      );
    }
    if (imageFile.size > MAX_VISION_IMAGE_BYTES) {
      return NextResponse.json(
        {
          error:
            "ছবির আকার ৪ এমবি-র বেশি। অনুগ্রহ করে ছোট আকারের JPG, PNG বা WEBP ছবি আপলোড করুন।",
          code: "too_large",
        },
        { status: 413 },
      );
    }
    // Process image strictly in transient memory — never written to disk/public or Geniffy.
    const bytes = new Uint8Array(await imageFile.arrayBuffer());
    const validated = validateVisionUpload({
      bytes,
      declaredMimeType: imageFile.type,
      scanId,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.errorBn, code: validated.code },
        { status: validated.code === "too_large" ? 413 : 400 },
      );
    }

    const geniffyOk = isGeniffyConfigured();
    // Single Geniffy briefing() call inside loadFarmMemoryBundle() using vision cue.
    const [bundle, weather] = await Promise.all([
      geniffyOk
        ? loadFarmMemoryBundle(session.farmerId, {
            briefingCue: `Mati Vision crop photo observations ${cropInput} ${plotInput} ${farmerNote}`,
            budgetChars: 3500,
          })
        : Promise.resolve(null),
      fetchWeatherForDistrict(session.districtId).catch(() => null),
    ]);

    const briefingText = bundle?.briefingText ?? "";
    const briefingUnavailable = geniffyOk
      ? Boolean(bundle?.briefingUnavailable)
      : true;
    const listUnavailable = geniffyOk
      ? Boolean(bundle?.listUnavailable)
      : true;

    const crop = cropInput || bundle?.profile?.crop || "অনির্ধারিত ফসল";
    const plot = plotInput || bundle?.profile?.plotName || "প্রধান জমি";

    // Look up previous saved AI visual observation ONLY inside THIS farmer's space.
    const previousRecord = compareToScanId
      ? (bundle?.visionRecords ?? []).find((r) => r.id === compareToScanId) ??
        null
      : null;

    if (compareToScanId && !previousRecord && geniffyOk && !listUnavailable) {
      return NextResponse.json(
        { error: "তুলনার জন্য নির্বাচিত আগের ছবির রেকর্ড পাওয়া যায়নি।" },
        { status: 404 },
      );
    }

    const symptoms = bundle?.symptoms ?? [];
    const cycloneRecords = bundle?.cycloneRecords ?? [];
    const diaryEntries = bundle?.diaryEntries ?? [];
    const prioritizedHistory = prioritizeVisionHistory({
      selectedPlot: plot,
      symptoms,
      cycloneRecords,
      diaryEntries,
    });
    const recalledContext: VisionRecalledContext = {
      selectedPlot: plot,
      briefingText,
      briefingUnavailable,
      listUnavailable,
      ...prioritizedHistory,
    };

    const systemPrompt = buildMatiVisionSystemPrompt({
      farmer: bundle?.profile ?? null,
      crop,
      plot,
      farmerNote,
      briefingText,
      briefingUnavailable,
      weather,
      symptoms,
      cycloneRecords,
      diaryEntries,
      previousScan: previousRecord?.analysis
        ? {
            date: previousRecord.date,
            crop: previousRecord.crop,
            plot: previousRecord.plot,
            farmerNote: previousRecord.farmerNote,
            visibleObservationsBn: previousRecord.analysis.visibleObservationsBn,
            suspectedCausesBn: previousRecord.analysis.suspectedCausesBn,
          }
        : null,
    });

    const aiRes = await generateStructuredJson<RawVisionModelOutput>({
      systemPrompt,
      userMessage: previousRecord
        ? "Examine the new crop photo carefully. Compare visible symptoms against the previously saved AI visual observations only (the original photo is unavailable). Respond strictly in JSON."
        : "Examine the crop photo carefully and separate visible observations from suspected possible causes. Never invent a diagnosis or prescribe chemicals. Respond strictly in JSON.",
      inlineImage: {
        mimeType: validated.mimeType,
        data: validated.base64,
      },
    });

    if (!aiRes.ok) {
      return NextResponse.json(
        {
          error: aiRes.error,
          code: aiRes.code,
          briefingUnavailable,
        },
        { status: aiRes.code === "missing_key" ? 503 : 502 },
      );
    }

    const today = getTodayIso();
    const analysis = normalizeVisionAnalysis({
      scanId,
      raw: aiRes.data,
      previousRecord: previousRecord
        ? { id: previousRecord.id, date: previousRecord.date }
        : null,
    });

    const record: Omit<CropVisionRecord, "analysis"> = {
      id: scanId,
      date: today,
      capturedAt: new Date().toISOString(),
      crop,
      plot,
      farmerNote,
      imageRef: validated.imageRef,
      sha256: validated.sha256,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      comparedToScanId: previousRecord?.id,
      source: "farmer_reported",
    };

    let savedToGeniffy = false;
    let saveError: string | undefined;
    if (geniffyOk) {
      try {
        await saveVisionScanToGeniffy(session.farmerId, { record, analysis });
        savedToGeniffy = true;
      } catch (err) {
        saveError =
          err instanceof Error
            ? `Geniffy-তে ছবির মেটাডেটা সংরক্ষণ করা যায়নি: ${err.message}`
            : "Geniffy-তে সংরক্ষণ ব্যর্থ হয়েছে।";
      }
    } else {
      saveError =
        "Geniffy API key কনফিগার করা নেই — বিশ্লেষণ দেখানো হয়েছে তবে স্থায়ীভাবে সংরক্ষিত হয়নি।";
    }

    return NextResponse.json({
      ok: true,
      record: { ...record, analysis },
      savedToGeniffy,
      saveError,
      briefingUnavailable,
      listUnavailable,
      recalledContext,
      rawPhotoStored: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `মাটি ভিশন প্রক্রিয়া ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json(
      { error: "প্রথমে কৃষক নির্বাচন করুন।" },
      { status: 401 },
    );
  }
  if (!isGeniffyConfigured()) {
    return NextResponse.json(
      {
        error:
          "Geniffy API key কনফিগার করা নেই (.env.local-এ GENIFFY_API_KEY যোগ করুন)।",
      },
      { status: 503 },
    );
  }

  try {
    const body = await req.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "সঠিক স্ক্যান আইডি দিন।" },
        { status: 400 },
      );
    }

    const deleted = await deleteVisionScanFromGeniffy(
      session.farmerId,
      parsed.data.scanId,
    );
    if (!deleted) {
      return NextResponse.json(
        { error: "ছবির রেকর্ডটি পাওয়া যায়নি।" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, deletedScanId: parsed.data.scanId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `রেকর্ড মুছে ফেলা যায়নি: ${message}` },
      { status: 500 },
    );
  }
}
