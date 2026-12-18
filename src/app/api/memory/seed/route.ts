import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth";
import { getDemoPresetById } from "@/lib/demo-farmers";
import {
  isGeniffyConfigured,
  saveCycloneRecordToGeniffy,
  saveDiaryEntryToGeniffy,
  saveProfileToGeniffy,
  saveSymptomRecordToGeniffy,
} from "@/lib/geniffy";

export async function POST() {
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

  const preset = getDemoPresetById(session.farmerId);
  if (!preset) {
    return NextResponse.json(
      { error: "শুধুমাত্র নমুনা (Synthetic Demo) প্রোফাইলে নমুনা ইতিহাস লোড করা যায়।" },
      { status: 400 },
    );
  }

  try {
    await saveProfileToGeniffy(session.farmerId, preset.profile);
    for (const c of preset.syntheticCyclones) {
      await saveCycloneRecordToGeniffy(session.farmerId, c);
    }
    for (const s of preset.syntheticSymptoms) {
      await saveSymptomRecordToGeniffy(session.farmerId, s);
    }
    for (const d of preset.syntheticDiary) {
      await saveDiaryEntryToGeniffy(session.farmerId, d);
    }

    return NextResponse.json({
      ok: true,
      seeded: {
        cyclones: preset.syntheticCyclones.length,
        symptoms: preset.syntheticSymptoms.length,
        diary: preset.syntheticDiary.length,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `নমুনা ডেটা সংরক্ষণ ব্যর্থ হয়েছে: ${message}` },
      { status: 500 },
    );
  }
}
