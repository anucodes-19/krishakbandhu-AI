import { Geniffy, NotFoundError, type Memory, type Source } from "geniffy";
import {
  FARMER_REGISTRY_SPACE,
  getFarmerSpaceName,
  sanitizeFarmerId,
} from "./auth";
import type {
  CropSymptomRecord,
  CropVisionAnalysis,
  CropVisionRecord,
  CycloneDamageRecord,
  DataOrigin,
  DiaryEntry,
  FarmMemoryBundle,
  FarmerProfile,
  MemoryCategory,
  MemoryProvenanceItem,
  NextActionItem,
  RegisteredFarmerSummary,
} from "./types";
import { getDistrictById } from "./districts";
import { getTodayIso } from "./dates";

const PROFILE_PATH = "/farm/profile.json";
const SYMPTOMS_PATH = "/farm/symptoms.json";
const SYMPTOM_ADVICE_PATH = "/farm/symptom-advice.json";
const VISION_RECORDS_PATH = "/farm/vision-records.json";
const VISION_ANALYSES_PATH = "/farm/vision-analyses.json";
const CYCLONES_PATH = "/farm/cyclones.json";
const DIARY_PATH = "/farm/diary.json";
const ACTION_PATH = "/farm/pending-action.json";
const REGISTRY_PATH = "/registry/farmers.json";

export function isGeniffyConfigured(): boolean {
  const key = process.env.GENIFFY_API_KEY?.trim();
  return Boolean(key && key !== "your_geniffy_api_key_here");
}

let cachedClient: Geniffy | null = null;
let cachedKey = "";

export function getGeniffyClient(): Geniffy | null {
  const key = process.env.GENIFFY_API_KEY?.trim();
  if (!key || key === "your_geniffy_api_key_here") return null;
  if (cachedClient && cachedKey === key) return cachedClient;
  cachedClient = new Geniffy({ apiKey: key });
  cachedKey = key;
  return cachedClient;
}

export function getFarmerSpaceClient(farmerId: string): {
  root: Geniffy;
  mem: Geniffy;
  spaceName: string;
} | null {
  const root = getGeniffyClient();
  if (!root) return null;
  const spaceName = getFarmerSpaceName(farmerId);
  return { root, mem: root.space(spaceName), spaceName };
}

async function readJsonFile<T>(mem: Geniffy, path: string, fallback: T): Promise<T> {
  try {
    const file = await mem.files.get(path);
    return JSON.parse(file.text) as T;
  } catch (err) {
    if (err instanceof NotFoundError) return fallback;
    // Older/empty spaces may return 404 without instance match.
    const status = (err as { status?: number })?.status;
    if (status === 404) return fallback;
    throw err;
  }
}

export async function writeJsonFile<T>(
  mem: Geniffy,
  path: string,
  data: T,
  labels?: Record<string, string>,
): Promise<void> {
  await mem.files.put(path, JSON.stringify(data, null, 2), labels ? { labels } : undefined);
}

export async function ensureFarmerIdentity(
  mem: Geniffy,
  name: string,
  about: string,
): Promise<void> {
  await mem.setTimezone("Asia/Kolkata", { dateOrder: "DMY" });
  await mem.setPerson(name, { about });
}

export async function saveProfileToGeniffy(
  farmerId: string,
  profile: FarmerProfile,
): Promise<void> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;
  const district = getDistrictById(profile.districtId);

  await ensureFarmerIdentity(
    mem,
    profile.name,
    `Small farmer in ${district.nameEn}, West Bengal. Crop: ${profile.crop} (${profile.variety}). Plot: ${profile.plotName}.`,
  );

  await writeJsonFile(mem, PROFILE_PATH, profile, {
    module: "profile",
    origin: profile.isSyntheticDemo ? "synthetic_demo" : "farmer_reported",
  });

  // Verify the file actually persisted in Geniffy before confirming success.
  const verifiedFile = await mem.files.get(PROFILE_PATH);
  const verifiedProfile = JSON.parse(verifiedFile.text) as FarmerProfile;
  if (
    !verifiedProfile ||
    verifiedProfile.id !== profile.id ||
    verifiedProfile.name !== profile.name
  ) {
    throw new Error(
      "Geniffy profile verification failed: saved profile did not match.",
    );
  }

  await mem.memories.add({
    text: `Farmer Profile Updated (${profile.updatedAt.slice(0, 10)}): Name ${profile.name}, Village ${profile.village}, District ${district.nameBn} (${district.nameEn}). Plot: ${profile.plotName} (${profile.plotSizeBigha} bigha), Soil: ${profile.soilType}. Active Crop: ${profile.crop} (${profile.variety}), Sown on ${profile.sowingDate}. Irrigation: ${profile.irrigationSource}. Past damage summary: ${profile.previousDamageSummary || "None reported"}.`,
    title: `খামারের তথ্য — ${profile.name}`,
    saidAt: profile.updatedAt,
    externalId: `profile_${farmerId}`,
    labels: {
      module: "profile",
      origin: profile.isSyntheticDemo ? "synthetic_demo" : "farmer_reported",
    },
  });

  if (!profile.isSyntheticDemo) {
    await upsertRegisteredFarmer({
      farmerId: profile.id,
      name: profile.name,
      districtId: profile.districtId,
      village: profile.village,
      crop: profile.crop,
      plotName: profile.plotName,
      createdAt: profile.updatedAt,
      updatedAt: profile.updatedAt,
    });
  }
}

export async function listRegisteredFarmers(): Promise<{
  farmers: RegisteredFarmerSummary[];
  error?: string;
}> {
  const root = getGeniffyClient();
  if (!root) {
    return {
      farmers: [],
      error: "Geniffy API key কনফিগার করা নেই।",
    };
  }
  try {
    const registry = root.space(FARMER_REGISTRY_SPACE);
    const farmers = await readJsonFile<RegisteredFarmerSummary[]>(
      registry,
      REGISTRY_PATH,
      [],
    );
    return {
      farmers: Array.isArray(farmers)
        ? farmers.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        : [],
    };
  } catch (err) {
    return {
      farmers: [],
      error:
        err instanceof Error
          ? `কৃষক তালিকা পড়া যায়নি: ${err.message}`
          : "কৃষক তালিকা পড়া যায়নি।",
    };
  }
}

export async function upsertRegisteredFarmer(
  entry: RegisteredFarmerSummary,
): Promise<void> {
  const root = getGeniffyClient();
  if (!root) throw new Error("GENIFFY_NOT_CONFIGURED");
  const registry = root.space(FARMER_REGISTRY_SPACE);
  const current = await readJsonFile<RegisteredFarmerSummary[]>(
    registry,
    REGISTRY_PATH,
    [],
  );
  const existing = current.find((f) => f.farmerId === entry.farmerId);
  const merged: RegisteredFarmerSummary = {
    ...entry,
    farmerId: sanitizeFarmerId(entry.farmerId),
    createdAt: existing?.createdAt ?? entry.createdAt,
  };
  const next = [
    merged,
    ...current.filter((f) => f.farmerId !== merged.farmerId),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  await writeJsonFile(registry, REGISTRY_PATH, next, {
    module: "registry",
    origin: "farmer_reported",
  });
}

export async function removeRegisteredFarmer(farmerId: string): Promise<void> {
  const root = getGeniffyClient();
  if (!root) return;
  const cleanId = sanitizeFarmerId(farmerId);
  const registry = root.space(FARMER_REGISTRY_SPACE);
  const current = await readJsonFile<RegisteredFarmerSummary[]>(
    registry,
    REGISTRY_PATH,
    [],
  );
  if (!current.some((f) => f.farmerId === cleanId)) return;
  const next = current.filter((f) => f.farmerId !== cleanId);
  await writeJsonFile(registry, REGISTRY_PATH, next, {
    module: "registry",
    origin: "farmer_reported",
  });
}

export async function readFarmerProfileFromGeniffy(
  farmerId: string,
): Promise<FarmerProfile | null> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  return readJsonFile<FarmerProfile | null>(pair.mem, PROFILE_PATH, null);
}

export async function saveSymptomRecordToGeniffy(
  farmerId: string,
  record: CropSymptomRecord,
): Promise<CropSymptomRecord[]> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;

  const current = await readJsonFile<CropSymptomRecord[]>(mem, SYMPTOMS_PATH, []);
  const { adviceSummary, ...farmerReportedRecord } = record;
  const next = [
    farmerReportedRecord,
    ...current.filter((r) => r.id !== record.id),
  ];
  await writeJsonFile(mem, SYMPTOMS_PATH, next, {
    module: "crop_doctor",
    origin: record.source,
  });

  if (adviceSummary) {
    const adviceMap = await readJsonFile<Record<string, string>>(
      mem,
      SYMPTOM_ADVICE_PATH,
      {},
    );
    adviceMap[record.id] = adviceSummary;
    await writeJsonFile(mem, SYMPTOM_ADVICE_PATH, adviceMap, {
      module: "crop_doctor",
      origin: "ai_advisory",
    });
  }

  const treatmentText = record.reportedTreatment
    ? `Treatment actually reported by farmer: ${record.reportedTreatment}`
    : "No treatment or spray was reported by farmer.";

  await mem.memories.add({
    text: `Crop Symptom Report (${record.date}): Crop ${record.crop} on plot ${record.plot}. Severity: ${record.severity}. Symptom observed: ${record.symptom}. ${treatmentText} Follow-up scheduled for ${record.followUpDate}. Status: ${record.status}.`,
    title: `ফসল লক্ষণ — ${record.crop} (${record.date})`,
    saidAt: record.date,
    externalId: `symptom_${record.id}`,
    labels: {
      module: "crop_doctor",
      origin: record.source,
    },
  });

  const mergedNext = next.map((item) =>
    item.id === record.id && adviceSummary ? { ...item, adviceSummary } : item,
  );
  return mergedNext;
}

export async function updateSymptomOutcomeInGeniffy(
  farmerId: string,
  params: {
    symptomId: string;
    outcome: "improved" | "same" | "worsened";
    outcomeNotes: string;
    outcomeDate: string;
    adviceSummary?: string;
    followUpDate?: string;
  },
): Promise<CropSymptomRecord | null> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;

  const current = await readJsonFile<CropSymptomRecord[]>(mem, SYMPTOMS_PATH, []);
  let updated: CropSymptomRecord | null = null;
  const next = current.map((item) => {
    if (item.id !== params.symptomId) return item;
    const { adviceSummary: _omit, ...rest } = item;
    void _omit;
    updated = {
      ...rest,
      status: params.outcome,
      outcomeNotes: params.outcomeNotes,
      outcomeDate: params.outcomeDate,
      followUpDate: params.followUpDate ?? item.followUpDate,
    };
    return updated;
  });

  if (!updated) return null;

  await writeJsonFile(mem, SYMPTOMS_PATH, next, {
    module: "crop_doctor",
    origin: "farmer_reported",
  });

  if (params.adviceSummary) {
    const adviceMap = await readJsonFile<Record<string, string>>(
      mem,
      SYMPTOM_ADVICE_PATH,
      {},
    );
    adviceMap[params.symptomId] = params.adviceSummary;
    await writeJsonFile(mem, SYMPTOM_ADVICE_PATH, adviceMap, {
      module: "crop_doctor",
      origin: "ai_advisory",
    });
  }

  const rec = updated as CropSymptomRecord;
  const outcomeLabel =
    params.outcome === "improved"
      ? "IMPROVED"
      : params.outcome === "worsened"
        ? "WORSENED"
        : "SAME";

  await mem.memories.add({
    text: `Crop Follow-up Outcome (${params.outcomeDate}) for symptom logged ${rec.date} on ${rec.crop} (${rec.plot}): Original symptom was "${rec.symptom}". Reported outcome: ${outcomeLabel}. Farmer note: ${params.outcomeNotes || "No extra note"}.`,
    title: `ফলো-আপ ফলাফল — ${rec.crop} (${params.outcomeDate})`,
    saidAt: params.outcomeDate,
    externalId: `outcome_${rec.id}_${params.outcomeDate}`,
    labels: {
      module: "crop_doctor",
      origin: "farmer_reported",
    },
  });

  return params.adviceSummary
    ? { ...rec, adviceSummary: params.adviceSummary }
    : rec;
}

export async function saveCycloneRecordToGeniffy(
  farmerId: string,
  record: CycloneDamageRecord,
): Promise<CycloneDamageRecord[]> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;

  const current = await readJsonFile<CycloneDamageRecord[]>(mem, CYCLONES_PATH, []);
  const next = [record, ...current.filter((r) => r.id !== record.id)].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  await writeJsonFile(mem, CYCLONES_PATH, next, {
    module: "cyclone_shield",
    origin: record.source,
  });

  const originTag =
    record.source === "synthetic_demo"
      ? "[SYNTHETIC HISTORICAL DEMO RECORD]"
      : "[FARMER REPORTED DAMAGE RECORD]";

  await mem.memories.add({
    text: `${originTag} Cyclone/Storm Event (${record.date}): ${record.eventName}. Affected crop: ${record.crop}, plot: ${record.plot}. Damage reported: ${record.damageSummary}${record.damagePercent !== undefined ? ` Estimated damage: ${record.damagePercent}%.` : ""}${record.reportedWindKmh ? ` Wind: ${record.reportedWindKmh} km/h.` : ""}${record.reportedRainMm ? ` Rain: ${record.reportedRainMm} mm.` : ""}${record.recoveryNotes ? ` Recovery steps: ${record.recoveryNotes}` : ""}`,
    title: `চক্রবাত ক্ষতি — ${record.eventName} (${record.date})`,
    saidAt: record.date,
    externalId: `cyclone_${record.id}`,
    labels: {
      module: "cyclone_shield",
      origin: record.source,
    },
  });

  return next;
}

export async function saveDiaryEntryToGeniffy(
  farmerId: string,
  entry: DiaryEntry,
): Promise<DiaryEntry[]> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;

  const current = await readJsonFile<DiaryEntry[]>(mem, DIARY_PATH, []);
  const next = [entry, ...current.filter((e) => e.id !== entry.id)].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  await writeJsonFile(mem, DIARY_PATH, next, {
    module: "crop_diary",
    origin: entry.source,
  });

  await mem.memories.add({
    text: `Crop Diary (${entry.date}, ${entry.type}): ${entry.title}. ${entry.details}${entry.inputUsed ? ` Input actually used: ${entry.inputUsed}` : " No chemical input reported."}`,
    title: `ডায়েরি — ${entry.title} (${entry.date})`,
    saidAt: entry.date,
    externalId: `diary_${entry.id}`,
    labels: {
      module: "crop_diary",
      origin: entry.source,
    },
  });

  return next;
}

export async function savePendingActionToGeniffy(
  farmerId: string,
  action: NextActionItem,
): Promise<void> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) return;
  await writeJsonFile(pair.mem, ACTION_PATH, action, {
    module: "chat",
    origin: "ai_advisory",
  });
}

export async function saveChatTurnToGeniffy(
  farmerId: string,
  params: {
    userMessage: string;
    assistantReply: string;
    nextAction: NextActionItem | null;
  },
): Promise<void> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const today = getTodayIso();

  await pair.mem.memories.add({
    messages: [
      { role: "user", content: params.userMessage },
      {
        role: "assistant",
        content: params.nextAction
          ? `${params.assistantReply}\n[Next Action due ${params.nextAction.dueDate}]: ${params.nextAction.actionBn}`
          : params.assistantReply,
      },
    ],
    title: `Ask Mati আলোচনা (${today})`,
    saidAt: new Date().toISOString(),
    timezone: "Asia/Kolkata",
    labels: {
      module: "chat",
      origin: "farmer_reported",
    },
  });

  if (params.nextAction) {
    await savePendingActionToGeniffy(farmerId, params.nextAction);
  }
}

export interface BriefingResult {
  text: string;
  unavailable: boolean;
}

export async function fetchBriefingResult(
  farmerId: string,
  cue?: string,
  budgetChars = 3500,
): Promise<BriefingResult> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) return { text: "", unavailable: true };
  try {
    const text = await pair.mem.briefing({
      cue: cue || "crop health, cyclone history, farm plot, pending actions",
      budgetChars,
    });
    return { text, unavailable: false };
  } catch {
    return { text: "", unavailable: true };
  }
}

export async function fetchBriefingForFarmer(
  farmerId: string,
  cue?: string,
  budgetChars = 3500,
): Promise<string> {
  const result = await fetchBriefingResult(farmerId, cue, budgetChars);
  return result.text;
}

function resolveOrigin(rawOrigin: string | undefined): DataOrigin {
  if (rawOrigin === "synthetic_demo") return "synthetic_demo";
  if (rawOrigin === "ai_advisory") return "ai_advisory";
  return "farmer_reported";
}

function mapModuleToLabel(
  moduleVal: string | undefined,
  origin?: DataOrigin,
): {
  category: MemoryCategory;
  originLabelBn: string;
} {
  if (origin === "ai_advisory") {
    if (moduleVal === "mati_vision") {
      return { category: "vision_scan", originLabelBn: "মাটির ভিশন বিশ্লেষণ (AI)" };
    }
    return { category: "action", originLabelBn: "মাটির পরামর্শ (AI)" };
  }
  switch (moduleVal) {
    case "profile":
      return { category: "profile", originLabelBn: "আমার খামার (প্রোফাইল)" };
    case "chat":
      return { category: "chat", originLabelBn: "মাটিকে জিজ্ঞেস (চ্যাট)" };
    case "crop_doctor":
      return { category: "crop_symptom", originLabelBn: "ফসল স্মৃতি চিকিৎসক" };
    case "mati_vision":
      return { category: "vision_scan", originLabelBn: "মাটি ভিশন (ছবির তথ্য)" };
    case "cyclone_shield":
      return { category: "cyclone_damage", originLabelBn: "চক্রবাত সুরক্ষা কবচ" };
    case "crop_diary":
      return { category: "diary", originLabelBn: "ফসলের ডায়েরি" };
    default:
      return { category: "diary", originLabelBn: "Geniffy স্মৃতি" };
  }
}

export async function loadFarmMemoryBundle(
  farmerId: string,
  opts?: {
    briefingText?: string;
    briefingUnavailable?: boolean;
    briefingCue?: string;
    budgetChars?: number;
  },
): Promise<FarmMemoryBundle> {
  const spaceName = getFarmerSpaceName(farmerId);
  const pair = getFarmerSpaceClient(farmerId);

  if (!pair) {
    return {
      farmerId,
      spaceName,
      geniffyConfigured: false,
      connectionStatus: "not_configured",
      briefingText: "",
      briefingUnavailable: true,
      listUnavailable: true,
      profile: null,
      symptoms: [],
      visionRecords: [],
      cycloneRecords: [],
      diaryEntries: [],
      pendingAction: null,
      provenanceItems: [],
      totalMemories: 0,
      error: "Geniffy API key কনফিগার করা নেই (.env.local-এ GENIFFY_API_KEY যোগ করুন)।",
    };
  }

  const { mem } = pair;
  const shouldFetchBriefing = opts?.briefingText === undefined;

  async function fetchAllMemories(): Promise<{
    memories: Memory[];
    total: number;
    error?: string;
  }> {
    try {
      const collected: Memory[] = [];
      let cursor: number | undefined;
      let total = 0;
      for (let pageIdx = 0; pageIdx < 3; pageIdx++) {
        const page = await mem.memories.list({ limit: 50, cursor });
        collected.push(...page.memories);
        total = page.total;
        if (page.next === null || page.next === undefined || page.memories.length === 0) {
          break;
        }
        cursor = page.next;
      }
      return { memories: collected, total };
    } catch (err) {
      return {
        memories: [],
        total: 0,
        error: err instanceof Error ? err.message : "Failed to list memories",
      };
    }
  }

  async function fetchSources(): Promise<{
    sources: Source[];
    total: number;
    error?: string;
  }> {
    try {
      const page = await mem.sources.list({ limit: 50 });
      return { sources: page.sources, total: page.total };
    } catch (err) {
      return {
        sources: [],
        total: 0,
        error: err instanceof Error ? err.message : "Failed to list sources",
      };
    }
  }

  const [
    briefingResult,
    profile,
    rawSymptoms,
    symptomAdviceMap,
    rawVisionRecords,
    visionAnalysisMap,
    cycloneRecords,
    diaryEntries,
    pendingAction,
    memoryPage,
    sourcePage,
  ] = await Promise.all([
    shouldFetchBriefing
      ? fetchBriefingResult(farmerId, opts?.briefingCue, opts?.budgetChars ?? 4000)
      : Promise.resolve({
          text: opts!.briefingText!,
          unavailable: Boolean(opts?.briefingUnavailable),
        }),
    readJsonFile<FarmerProfile | null>(mem, PROFILE_PATH, null),
    readJsonFile<CropSymptomRecord[]>(mem, SYMPTOMS_PATH, []),
    readJsonFile<Record<string, string>>(mem, SYMPTOM_ADVICE_PATH, {}),
    readJsonFile<CropVisionRecord[]>(mem, VISION_RECORDS_PATH, []),
    readJsonFile<Record<string, CropVisionAnalysis>>(mem, VISION_ANALYSES_PATH, {}),
    readJsonFile<CycloneDamageRecord[]>(mem, CYCLONES_PATH, []),
    readJsonFile<DiaryEntry[]>(mem, DIARY_PATH, []),
    readJsonFile<NextActionItem | null>(mem, ACTION_PATH, null),
    fetchAllMemories(),
    fetchSources(),
  ]);

  const listErrors: string[] = [];
  if (memoryPage.error) listErrors.push(`memories: ${memoryPage.error}`);
  if (sourcePage.error) listErrors.push(`sources: ${sourcePage.error}`);
  if (briefingResult.unavailable) listErrors.push("briefing unavailable");
  const listUnavailable = Boolean(memoryPage.error || sourcePage.error);
  const connectionStatus =
    listErrors.length > 0 ? "error" : "connected";
  const combinedError =
    listErrors.length > 0
      ? `Geniffy API থেকে তথ্য আনতে সমস্যা হয়েছে (${listErrors.join("; ")})। এটি খালি মেমোরি স্পেস নয়।`
      : undefined;

  const symptoms = rawSymptoms.map((s) =>
    symptomAdviceMap[s.id] ? { ...s, adviceSummary: symptomAdviceMap[s.id] } : s,
  );
  const visionRecords = rawVisionRecords.map((r) =>
    visionAnalysisMap[r.id] ? { ...r, analysis: visionAnalysisMap[r.id] } : r,
  );

  const provenanceItems: MemoryProvenanceItem[] = [];

  // Prefer learned Geniffy memories first for genuine provenance transparency
  for (const m of memoryPage.memories) {
    const labels = m.source?.labels ?? {};
    const origin = resolveOrigin(labels.origin);
    const mapped = mapModuleToLabel(labels.module, origin);
    provenanceItems.push({
      id: `mem-${m.id}`,
      category: mapped.category,
      date: m.date ?? (m.said_at ? m.said_at.slice(0, 10) : getTodayIso()),
      summary: m.text,
      rawText: m.quote ?? m.text,
      originLabelBn: mapped.originLabelBn,
      source: origin,
      geniffyMemoryId: String(m.id),
    });
  }

  // Also surface recently added Geniffy sources still being learned ("reading" / "waiting")
  // so farmers immediately see newly saved notes alongside already-learned memories.
  const learnedSourceIds = new Set(
    memoryPage.memories
      .map((m) => m.source?.id)
      .filter((id): id is string => Boolean(id)),
  );
  for (const s of sourcePage.sources) {
    if (s.title.startsWith("/farm/")) continue;
    if (learnedSourceIds.has(s.id) && s.status === "learned") continue;
    if (memoryPage.memories.length > 0 && s.status === "learned") continue;
    const origin = resolveOrigin(s.labels?.origin);
    const mapped = mapModuleToLabel(s.labels?.module, origin);
    provenanceItems.push({
      id: `src-${s.id}`,
      category: mapped.category,
      date: s.added_at ? s.added_at.slice(0, 10) : getTodayIso(),
      summary: `${s.title} (${s.status === "reading" ? "Geniffy শিখছে..." : s.status === "waiting" ? "অপেক্ষমাণ" : s.status})`,
      rawText: s.title,
      originLabelBn: mapped.originLabelBn,
      source: origin,
    });
  }

  const totalMemories = Math.max(
    memoryPage.total,
    sourcePage.sources.filter((s) => !s.title.startsWith("/farm/")).length,
  );

  return {
    farmerId,
    spaceName,
    geniffyConfigured: true,
    connectionStatus,
    briefingText: briefingResult.text,
    briefingUnavailable: briefingResult.unavailable,
    listUnavailable,
    profile,
    symptoms,
    visionRecords,
    cycloneRecords,
    diaryEntries,
    pendingAction,
    provenanceItems,
    totalMemories,
    error: combinedError,
  };
}

/**
 * Corrects an outdated or wrong Geniffy memory using the official SDK method.
 * Marks the old memory invalid so it is never recalled again, and learns the corrected fact.
 */
export async function correctFarmerMemory(
  farmerId: string,
  memoryId: number,
  correctedText: string,
): Promise<{ id: number; corrected: boolean }> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const result = await pair.mem.memories.correct(memoryId, correctedText);
  return { id: result.id, corrected: result.corrected };
}

/**
 * Permanently removes a single learned Geniffy memory inside this farmer's isolated space.
 */
export async function deleteFarmerMemory(
  farmerId: string,
  memoryId: number,
): Promise<void> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  await pair.mem.memories.delete(memoryId);
}

/**
 * Saves Mati Vision farmer-reported image metadata (NO raw image bytes) separately
 * from AI-generated visual analysis inside the farmer's isolated Geniffy space.
 */
export async function saveVisionScanToGeniffy(
  farmerId: string,
  params: {
    record: Omit<CropVisionRecord, "analysis">;
    analysis: CropVisionAnalysis;
  },
): Promise<CropVisionRecord[]> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;

  const { record, analysis } = params;
  const [currentRecords, currentAnalyses] = await Promise.all([
    readJsonFile<CropVisionRecord[]>(mem, VISION_RECORDS_PATH, []),
    readJsonFile<Record<string, CropVisionAnalysis>>(mem, VISION_ANALYSES_PATH, {}),
  ]);

  const nextRecords = [
    record,
    ...currentRecords.filter((r) => r.id !== record.id),
  ].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  const nextAnalyses: Record<string, CropVisionAnalysis> = {
    ...currentAnalyses,
    [record.id]: analysis,
  };

  await Promise.all([
    writeJsonFile(mem, VISION_RECORDS_PATH, nextRecords, {
      module: "mati_vision",
      origin: "farmer_reported",
    }),
    writeJsonFile(mem, VISION_ANALYSES_PATH, nextAnalyses, {
      module: "mati_vision",
      origin: "ai_advisory",
    }),
  ]);

  // Farmer-reported fact memory ONLY — never mix AI observations or suspected causes here.
  await mem.memories.add({
    text: `Mati Vision Photo Submission (${record.date}): Farmer uploaded a crop photo (${record.mimeType}, ${Math.round(record.sizeBytes / 1024)} KB, ref ${record.imageRef}) for crop ${record.crop} on plot ${record.plot}.${record.farmerNote ? ` Farmer note: ${record.farmerNote}.` : ""}${record.comparedToScanId ? ` Follow-up comparison requested against scan ${record.comparedToScanId}.` : ""} Raw image was not stored.`,
    title: `মাটি ভিশন ছবি — ${record.crop} (${record.date})`,
    saidAt: record.capturedAt,
    externalId: `vision_${record.id}`,
    labels: {
      module: "mati_vision",
      origin: "farmer_reported",
    },
  });

  // Separate AI visual observation memory tagged strictly as ai_advisory.
  const obsSummary = analysis.visibleObservationsBn.join("; ");
  const causesSummary = analysis.suspectedCausesBn.length
    ? analysis.suspectedCausesBn.join("; ")
    : "none suggested";
  await mem.memories.add({
    text: `AI Visual Observation for scan ${record.id} (${record.date}, ${record.crop}, ${record.plot}) — imageQuality: ${analysis.imageQuality}, confidence: ${analysis.confidence}. Visible observations: ${obsSummary}. Possible causes (NOT definitive diagnosis): ${causesSummary}.`,
    title: `মাটির ভিশন বিশ্লেষণ (AI) — ${record.crop} (${record.date})`,
    saidAt: analysis.analyzedAt,
    externalId: `vision_ai_${record.id}`,
    labels: {
      module: "mati_vision",
      origin: "ai_advisory",
    },
  });

  return nextRecords.map((r) =>
    nextAnalyses[r.id] ? { ...r, analysis: nextAnalyses[r.id] } : r,
  );
}

/**
 * Deletes a single Mati Vision scan record, its separated AI analysis, and its Geniffy sources
 * from the active farmer's isolated memory space.
 */
export async function deleteVisionScanFromGeniffy(
  farmerId: string,
  scanId: string,
): Promise<boolean> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  const { mem } = pair;

  const [currentRecords, currentAnalyses] = await Promise.all([
    readJsonFile<CropVisionRecord[]>(mem, VISION_RECORDS_PATH, []),
    readJsonFile<Record<string, CropVisionAnalysis>>(mem, VISION_ANALYSES_PATH, {}),
  ]);

  const existed = currentRecords.some((r) => r.id === scanId);
  if (!existed) return false;

  const nextRecords = currentRecords.filter((r) => r.id !== scanId);
  const nextAnalyses = { ...currentAnalyses };
  delete nextAnalyses[scanId];

  await Promise.all([
    writeJsonFile(mem, VISION_RECORDS_PATH, nextRecords, {
      module: "mati_vision",
      origin: "farmer_reported",
    }),
    writeJsonFile(mem, VISION_ANALYSES_PATH, nextAnalyses, {
      module: "mati_vision",
      origin: "ai_advisory",
    }),
    mem.sources.delete({ externalId: `vision_${scanId}` }).catch(() => {}),
    mem.sources.delete({ externalId: `vision_ai_${scanId}` }).catch(() => {}),
  ]);

  return true;
}

export async function forgetFarmerSpace(farmerId: string): Promise<void> {
  const pair = getFarmerSpaceClient(farmerId);
  if (!pair) throw new Error("GENIFFY_NOT_CONFIGURED");
  await pair.root.forgetSpace(pair.spaceName);
  await removeRegisteredFarmer(farmerId).catch(() => {});
}
