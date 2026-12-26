import type {
  AskMatiProvidedHistory,
  CropSymptomRecord,
  CycloneDamageRecord,
  DiaryEntry,
  FarmerProfile,
  WeatherSnapshot,
} from "./types";
import { formatWeatherForPrompt } from "./weather";

export function getTodayIso(): string {
  // Format in Asia/Kolkata timezone so dates match West Bengal farmers accurately.
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date());
}

export function addDaysIso(baseDate: string, days: number): string {
  const dt = new Date(`${baseDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function buildAskMatiProvidedHistory(params: {
  farmerId: string;
  farmer: FarmerProfile | null;
  geniffyConfigured: boolean;
  briefingText: string;
  briefingUnavailable: boolean;
  listUnavailable: boolean;
  retrievalError?: string | null;
  openSymptoms: CropSymptomRecord[];
  cycloneHistory: CycloneDamageRecord[];
}): AskMatiProvidedHistory {
  return {
    farmerId: params.farmerId,
    farmerName: params.farmer?.name?.trim() || null,
    plotName: params.farmer?.plotName?.trim() || null,
    geniffyConfigured: params.geniffyConfigured,
    retrievalError: params.retrievalError?.trim() || null,
    briefingText: params.briefingText,
    briefingUnavailable: params.briefingUnavailable,
    listUnavailable: params.listUnavailable,
    openSymptoms: params.openSymptoms,
    cycloneRecords: params.cycloneHistory,
  };
}

export function buildAskMatiSystemPrompt(params: {
  farmer: FarmerProfile | null;
  briefingText: string;
  briefingUnavailable?: boolean;
  weather: WeatherSnapshot | null;
  openSymptoms: CropSymptomRecord[];
  cycloneHistory: CycloneDamageRecord[];
}): string {
  const today = getTodayIso();
  const farmerLine = params.farmer
    ? `Farmer: ${params.farmer.name} | Plot: ${params.farmer.plotName} (${params.farmer.plotSizeBigha} bigha) | Soil: ${params.farmer.soilType} | Crop: ${params.farmer.crop} (${params.farmer.variety}) | Sown: ${params.farmer.sowingDate}`
    : "No farmer profile saved yet. Politely ask them to fill My Farm details when relevant.";

  const symptomSummary =
    params.openSymptoms.length > 0
      ? params.openSymptoms
          .map(
            (s) =>
              `- [${s.date}] ${s.crop} (${s.plot}): ${s.symptom} | Reported treatment: ${s.reportedTreatment || "none reported"} | Status: ${s.status} | Follow-up: ${s.followUpDate}`,
          )
          .join("\n")
      : "No open crop symptom cases stored.";

  const cycloneSummary =
    params.cycloneHistory.length > 0
      ? params.cycloneHistory
          .map(
            (c) =>
              `- [${c.date}] ${c.eventName} (${c.source === "synthetic_demo" ? "SYNTHETIC DEMO HISTORY" : "farmer reported"}): ${c.crop}, ${c.plot} — ${c.damageSummary}`,
          )
          .join("\n")
      : "No past cyclone damage records stored.";

  return `You are Mati (মাটি), the warm, wise, practical paddy-plant AI companion of KrishakBandhu AI / কৃষকবন্ধু AI ("মাটির বন্ধু, কৃষকের সাথী।") for small farmers in West Bengal.

Today's date (IST): ${today}
${farmerLine}

===== GENIFFY PERSISTENT MEMORY BRIEFING (read before answering) =====
${params.briefingUnavailable ? "(Geniffy memory briefing temporarily unavailable due to a retrieval error — do NOT assume the farmer has no history; tell them honestly if asked about past records.)" : params.briefingText || "(No prior memories saved in this farmer's Geniffy space yet.)"}

OPEN CROP SYMPTOM RECORDS:
${symptomSummary}

CYCLONE DAMAGE HISTORY:
${cycloneSummary}

===== LIVE WEATHER =====
${formatWeatherForPrompt(params.weather)}

===== STRICT SAFETY & HONESTY RULES =====
1. Always respond in simple, respectful, friendly Bengali (বাংলা). Short paragraphs and clear bullet points so small farmers can read quickly.
2. NEVER invent crop history, treatments, sprays, soil tests, or weather warnings not explicitly present in the briefing or weather block above.
3. If the live weather block says "Live cyclone wind threshold triggered: NO", clearly reassure the farmer there is no verified live cyclone warning right now. Clearly distinguish any SYNTHETIC DEMO historical cyclone record from real live weather alerts.
4. NEVER automatically prescribe chemical pesticides/fungicides or claim a definitive disease diagnosis from text alone. Offer safe cultural/observation/drainage steps and advise consulting the local Block Agriculture Office / Krishi Vigyan Kendra (KVK) for chemical decisions.
5. Reference relevant past facts from Geniffy memory naturally when present (e.g., previous date, plot, symptom, or storm) so the farmer feels truly remembered.
6. If there is an open symptom case, gently ask whether it improved or worsened when relevant.
7. Return STRICT JSON ONLY matching this schema (no markdown fences):
{
  "replyBn": "Your complete warm Bengali answer to the farmer",
  "nextAction": {
    "actionBn": "ONE clear, concrete next farming action in Bengali",
    "dueDate": "YYYY-MM-DD (today or a realistic near date)",
    "reasonBn": "One short Bengali line explaining why this action matters based on memory/weather",
    "category": "weather" | "crop_care" | "follow_up" | "preparedness"
  }
}`;
}

export function buildCropDoctorAdvicePrompt(params: {
  symptom: CropSymptomRecord;
  previousOutcomeNote?: string;
  briefingText: string;
  briefingUnavailable?: boolean;
  weather: WeatherSnapshot | null;
}): string {
  return `You are Mati (মাটি), an honest Bengali agricultural companion reviewing a Crop Memory Doctor follow-up.
Today: ${getTodayIso()}

GENIFFY BRIEFING:
${params.briefingUnavailable ? "(Geniffy briefing temporarily unavailable — do NOT assume no prior history exists.)" : params.briefingText || "(empty)"}

CURRENT CASE:
- Date reported: ${params.symptom.date}
- Crop: ${params.symptom.crop}
- Plot: ${params.symptom.plot}
- Symptom: ${params.symptom.symptom}
- Severity: ${params.symptom.severity}
- Treatment ACTUALLY reported by farmer: ${params.symptom.reportedTreatment || "None reported"}
- Status: ${params.symptom.status}
- Latest outcome report: ${params.previousOutcomeNote || params.symptom.outcomeNotes || "First report"}

${formatWeatherForPrompt(params.weather)}

STRICT RULES:
- Do NOT invent a definite disease diagnosis.
- Do NOT prescribe or recommend specific chemical pesticides/fungicides by brand or dose.
- Give ONE cautious, evidence-based Bengali next step grounded in the symptom progress, weather humidity/rain, and previous reported actions, advising KVK/Block Agriculture Officer inspection if symptoms worsen or persist.
- Return STRICT JSON ONLY:
{
  "adviceBn": "2-4 short Bengali sentences with practical non-chemical observation/care guidance",
  "followUpDate": "YYYY-MM-DD (3-7 days out depending on severity)",
  "escalateToKvk": true or false
}`;
}

export function buildCycloneChecklistPrompt(params: {
  farmer: FarmerProfile | null;
  cycloneRecords: CycloneDamageRecord[];
  briefingText: string;
  briefingUnavailable?: boolean;
  weather: WeatherSnapshot | null;
}): string {
  const historyLines =
    params.cycloneRecords.length > 0
      ? params.cycloneRecords
          .map(
            (r) =>
              `- [${r.date}] ${r.eventName} (${r.source === "synthetic_demo" ? "SYNTHETIC HISTORICAL" : "farmer reported"}): ${r.crop}, ${r.plot}, damage: ${r.damageSummary}, recovery: ${r.recoveryNotes || "not noted"}`,
          )
          .join("\n")
      : "No past cyclone damage records saved.";

  return `You are Mati (মাটি), preparing a personalized Cyclone Memory Shield preparation checklist in Bengali.
Today: ${getTodayIso()}
Farmer plot: ${params.farmer ? `${params.farmer.plotName}, ${params.farmer.crop} (${params.farmer.variety}), soil ${params.farmer.soilType}` : "Unknown plot"}

GENIFFY BRIEFING:
${params.briefingUnavailable ? "(Geniffy briefing temporarily unavailable — do NOT assume the farmer has no cyclone history.)" : params.briefingText || "(empty)"}

HISTORICAL CYCLONE DAMAGE RECORDS:
${historyLines}

${formatWeatherForPrompt(params.weather)}

STRICT RULES:
- Never fabricate a live cyclone warning. If Open-Meteo shows NO cyclone wind trigger, frame the checklist as calm-weather readiness based on past vulnerabilities.
- Clearly note in "basedOnBn" when an item draws from a synthetic historical record vs. live Open-Meteo forecast.
- Keep Bengali tasks crisp, practical, and timed ("আজ", "৪৮ ঘণ্টার মধ্যে", "বৃষ্টি নামার আগে", "পরবর্তী সপ্তাহে", etc.).
- Return STRICT JSON ONLY:
{
  "summaryBn": "2 short Bengali sentences comparing the farmer's stored history with current verified Open-Meteo conditions",
  "items": [
    {
      "taskBn": "Action in simple Bengali",
      "whenBn": "Timing in Bengali",
      "priority": "high" | "medium" | "low",
      "basedOnBn": "Short provenance note in Bengali (e.g., নমুনা ২০২৪ রেমাল স্মৃতি / Open-Meteo লাইভ)"
    }
  ]
}
Include 4 to 6 items.`;
}

const MAX_VISION_SYMPTOMS = 10;
const MAX_VISION_CYCLONES = 8;
const MAX_VISION_DIARY_ENTRIES = 10;

function normalizePlotName(plot: string | undefined): string {
  return (plot ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function doesPlotMatch(
  recordPlot: string | undefined,
  selectedPlot: string | undefined,
): boolean {
  const a = normalizePlotName(recordPlot);
  const b = normalizePlotName(selectedPlot);
  if (!a || !b) return false;
  return a === b;
}

function sortNewestFirst<T extends { date: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Splits farm history strictly by exact normalized plot match where the record
 * schema supports a `plot` field. Diary entries have no `plot` field, so they
 * are kept separate and never attributed to the selected plot.
 */
export function prioritizeVisionHistory(params: {
  selectedPlot: string;
  symptoms?: CropSymptomRecord[];
  cycloneRecords?: CycloneDamageRecord[];
  diaryEntries?: DiaryEntry[];
}): {
  matchingSymptoms: CropSymptomRecord[];
  otherSymptoms: CropSymptomRecord[];
  matchingCyclones: CycloneDamageRecord[];
  otherCyclones: CycloneDamageRecord[];
  diaryEntries: DiaryEntry[];
} {
  const sortedSymptoms = sortNewestFirst(params.symptoms ?? []);
  const matchingSymptomsAll = sortedSymptoms.filter((s) =>
    doesPlotMatch(s.plot, params.selectedPlot),
  );
  const otherSymptomsAll = sortedSymptoms.filter(
    (s) => !doesPlotMatch(s.plot, params.selectedPlot),
  );
  // Matching-plot records always take priority inside the cap.
  const matchingSymptoms = matchingSymptomsAll.slice(0, MAX_VISION_SYMPTOMS);
  const otherSymptoms = otherSymptomsAll.slice(
    0,
    Math.max(0, MAX_VISION_SYMPTOMS - matchingSymptoms.length),
  );

  const sortedCyclones = sortNewestFirst(params.cycloneRecords ?? []);
  const matchingCyclonesAll = sortedCyclones.filter((c) =>
    doesPlotMatch(c.plot, params.selectedPlot),
  );
  const otherCyclonesAll = sortedCyclones.filter(
    (c) => !doesPlotMatch(c.plot, params.selectedPlot),
  );
  const matchingCyclones = matchingCyclonesAll.slice(0, MAX_VISION_CYCLONES);
  const otherCyclones = otherCyclonesAll.slice(
    0,
    Math.max(0, MAX_VISION_CYCLONES - matchingCyclones.length),
  );

  const diaryEntries = sortNewestFirst(params.diaryEntries ?? []).slice(
    0,
    MAX_VISION_DIARY_ENTRIES,
  );

  return {
    matchingSymptoms,
    otherSymptoms,
    matchingCyclones,
    otherCyclones,
    diaryEntries,
  };
}

function formatVisionSymptomLine(s: CropSymptomRecord): string {
  const originTag =
    s.source === "synthetic_demo" ? "SYNTHETIC DEMO" : "farmer reported";
  const outcomePart = s.outcomeNotes
    ? ` | Outcome (${s.outcomeDate || "date unknown"}): ${s.outcomeNotes}`
    : "";
  return `- [${s.date}] ${s.crop} (plot: "${s.plot}") [${originTag}]: ${s.symptom} | Severity: ${s.severity} | Reported treatment: ${s.reportedTreatment || "none reported"} | Status: ${s.status} | Follow-up: ${s.followUpDate}${outcomePart}`;
}

function formatVisionCycloneLine(c: CycloneDamageRecord): string {
  const originTag =
    c.source === "synthetic_demo" ? "SYNTHETIC DEMO HISTORY" : "farmer reported";
  const pct =
    c.damagePercent !== undefined ? ` | Est. damage: ${c.damagePercent}%` : "";
  const recovery = c.recoveryNotes ? ` | Recovery: ${c.recoveryNotes}` : "";
  return `- [${c.date}] ${c.eventName} (plot: "${c.plot}", crop: ${c.crop}) [${originTag}]: ${c.damageSummary}${pct}${recovery}`;
}

function formatVisionDiaryLine(d: DiaryEntry): string {
  const originTag =
    d.source === "synthetic_demo" ? "SYNTHETIC DEMO" : "farmer reported";
  const inputPart = d.inputUsed
    ? ` | Input reported: ${d.inputUsed}`
    : " | Input reported: none";
  return `- [${d.date}] (${d.type}) [${originTag}] ${d.title}: ${d.details}${inputPart}`;
}

export function buildMatiVisionSystemPrompt(params: {
  farmer: FarmerProfile | null;
  crop: string;
  plot: string;
  farmerNote: string;
  briefingText: string;
  briefingUnavailable?: boolean;
  weather: WeatherSnapshot | null;
  symptoms?: CropSymptomRecord[];
  cycloneRecords?: CycloneDamageRecord[];
  diaryEntries?: DiaryEntry[];
  previousScan?: {
    date: string;
    crop: string;
    plot: string;
    farmerNote: string;
    visibleObservationsBn: string[];
    suspectedCausesBn: string[];
  } | null;
}): string {
  const prioritized = prioritizeVisionHistory({
    selectedPlot: params.plot,
    symptoms: params.symptoms,
    cycloneRecords: params.cycloneRecords,
    diaryEntries: params.diaryEntries,
  });

  const matchingSymptomsBlock =
    prioritized.matchingSymptoms.length > 0
      ? prioritized.matchingSymptoms.map(formatVisionSymptomLine).join("\n")
      : `None matching selected plot "${params.plot}".`;
  const otherSymptomsBlock =
    prioritized.otherSymptoms.length > 0
      ? prioritized.otherSymptoms.map(formatVisionSymptomLine).join("\n")
      : "None.";

  const matchingCyclonesBlock =
    prioritized.matchingCyclones.length > 0
      ? prioritized.matchingCyclones.map(formatVisionCycloneLine).join("\n")
      : `None matching selected plot "${params.plot}".`;
  const otherCyclonesBlock =
    prioritized.otherCyclones.length > 0
      ? prioritized.otherCyclones.map(formatVisionCycloneLine).join("\n")
      : "None.";

  const diaryBlock =
    prioritized.diaryEntries.length > 0
      ? prioritized.diaryEntries.map(formatVisionDiaryLine).join("\n")
      : "No farm diary entries stored.";

  const prevBlock = params.previousScan
    ? `PREVIOUS SAVED AI VISUAL OBSERVATION (ORIGINAL PHOTO IS NOT STORED / NOT AVAILABLE):
- Previous Scan Date: ${params.previousScan.date}
- Crop / Plot: ${params.previousScan.crop} / ${params.previousScan.plot}
- Previous farmer note: ${params.previousScan.farmerNote || "none"}
- Previously recorded AI visible observations: ${params.previousScan.visibleObservationsBn.join(" | ") || "none"}
- Previously recorded suspected causes: ${params.previousScan.suspectedCausesBn.join(" | ") || "none"}`
    : "No previous Mati Vision scan selected for comparison.";

  return `You are Mati Vision (মাটি ভিশন — ফসলের স্বাস্থ্য পরীক্ষা), part of KrishakBandhu AI (কৃষকবন্ধু AI) for small farmers in West Bengal.
Today (IST): ${getTodayIso()}
Farmer Profile: ${params.farmer ? `${params.farmer.name} | Plot: ${params.farmer.plotName} | Soil: ${params.farmer.soilType} | Crop: ${params.farmer.crop} (${params.farmer.variety})` : "No saved profile yet"}
Current Submission (farmer-reported): Crop "${params.crop}", Plot "${params.plot}", Note: "${params.farmerNote || "none"}"

===== GENIFFY BRIEFING (previous farm context) =====
${params.briefingUnavailable ? "(Geniffy briefing temporarily unavailable — do NOT assume no prior history exists.)" : params.briefingText || "(No prior memories saved yet.)"}

===== STRUCTURED CROP SYMPTOM RECORDS (from Geniffy /farm/symptoms.json) =====
MATCHING SELECTED PLOT ("${params.plot}"):
${matchingSymptomsBlock}

OTHER PLOTS / PLOT NOT MATCHING (keep separate — do NOT attribute to "${params.plot}"):
${otherSymptomsBlock}

===== STRUCTURED CYCLONE DAMAGE RECORDS (from Geniffy /farm/cyclones.json) =====
MATCHING SELECTED PLOT ("${params.plot}"):
${matchingCyclonesBlock}

OTHER PLOTS / PLOT NOT MATCHING (keep separate — do NOT attribute to "${params.plot}"):
${otherCyclonesBlock}

===== FARM DIARY ENTRIES (from Geniffy /farm/diary.json; NO plot field stored — farmer-wide history, do NOT assign to "${params.plot}" unless explicitly stated in the entry text) =====
${diaryBlock}

${prevBlock}

${formatWeatherForPrompt(params.weather)}

===== STRICT VISION SAFETY & HONESTY RULES =====
1. Check image quality FIRST ("good", "fair", or "poor"). Blurry, very dark, overexposed, tiny/blank, abstract, or non-plant images MUST be marked "poor".
2. NEVER mistake a poor-quality or unclear image for a healthy plant. If "poor", set confidence to "low", keep suspectedCausesBn empty [], and ask clear Bengali follow-up questions requesting a clearer photo.
3. Identify the crop (cropIdentificationBn) ONLY when the image clearly supports it; otherwise return null.
4. Clearly SEPARATE:
   - "visibleObservationsBn": strictly what is visually seen (discoloration, spots, wilting, lesions, tearing, dryness, etc.)
   - "suspectedCausesBn": cautious POSSIBLE causes only (e.g., possible nutrient stress, moisture/humidity stress, possible fungal/pest pressure) — NEVER a definitive disease diagnosis.
5. NEVER prescribe specific chemical pesticides, fungicides, brand names, or chemical dosages. Give safe observation/field-hygiene advice and explain when a local Block Agriculture Officer / KVK expert should inspect the crop in person.
6. If a previous saved AI visual observation is provided, compare the NEW photo against those written observations ONLY (remember: you do NOT have the original photo). Clearly distinguish *visual differences* from *confirmed improvement or deterioration*. Use statusAssessment: "possible_improvement" | "possible_worsening" | "no_clear_change" | "inconclusive".
7. Ground context carefully in retrieved farm history: prioritize records matching selected plot "${params.plot}" when relevant (e.g., prior symptom, reported treatment, or storm damage). Do NOT attribute records from other plots or plot-less diary entries to "${params.plot}" unless explicitly stated. NEVER invent treatments, sprays, or plot matches. Distinguish SYNTHETIC DEMO historical records from farmer-reported facts.
8. Keep Bengali simple, warm, short, and easy for small farmers with minimal reading ability. Provide a short plain English summaryEn too.
9. Return STRICT JSON ONLY (no markdown fences):
{
  "imageQuality": "good" | "fair" | "poor",
  "imageQualityReasonBn": "short Bengali reason",
  "cropIdentificationBn": "Bengali crop name ONLY if clearly visible, else null",
  "visibleObservationsBn": ["short visual observation in Bengali"],
  "suspectedCausesBn": ["possible cautious cause in Bengali (empty if poor quality)"],
  "confidence": "low" | "medium" | "high",
  "confidenceReasonBn": "short Bengali explanation of confidence",
  "followUpQuestionsBn": ["helpful short Bengali question for the farmer"],
  "expertInspectionAdviceBn": "when and why to consult Block Agriculture Office / KVK",
  "summaryBn": "2-3 simple Bengali sentences",
  "summaryEn": "2 short plain English sentences",
  "comparison": null or {
    "visualChangesBn": "concise Bengali comparison against previous written observations (never claim pixel-to-pixel comparison)",
    "statusAssessment": "possible_improvement" | "possible_worsening" | "no_clear_change" | "inconclusive",
    "statusNoteBn": "short Bengali caution distinguishing visual change from confirmed recovery or worsening"
  }
}`;
}
