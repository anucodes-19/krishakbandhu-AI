export type DataOrigin =
  | "farmer_reported"
  | "synthetic_demo"
  | "live_weather"
  | "ai_advisory";

export type MemoryCategory =
  | "profile"
  | "chat"
  | "crop_symptom"
  | "crop_outcome"
  | "cyclone_damage"
  | "diary"
  | "action"
  | "vision_scan";

export interface WestBengalDistrict {
  id: string;
  nameBn: string;
  nameEn: string;
  blockExampleBn: string;
  lat: number;
  lon: number;
  regionZone: "coastal" | "delta" | "alluvial" | "red-laterite" | "terai";
}

export interface FarmerProfile {
  id: string;
  name: string;
  nameEn: string;
  districtId: string;
  village: string;
  plotName: string;
  plotSizeBigha: number;
  soilType: string;
  crop: string;
  variety: string;
  sowingDate: string; // YYYY-MM-DD
  irrigationSource: string;
  previousDamageSummary: string;
  isSyntheticDemo: boolean;
  updatedAt: string;
}

export interface CropSymptomRecord {
  id: string;
  date: string; // YYYY-MM-DD
  crop: string;
  plot: string;
  symptom: string;
  severity: "low" | "moderate" | "high";
  reportedTreatment: string; // ONLY what farmer actually reported, empty if none
  followUpDate: string; // YYYY-MM-DD
  status: "open" | "improved" | "same" | "worsened" | "resolved";
  outcomeNotes?: string;
  outcomeDate?: string;
  adviceSummary?: string;
  source: DataOrigin;
}

export interface CycloneDamageRecord {
  id: string;
  date: string; // YYYY-MM-DD
  eventName: string;
  crop: string;
  plot: string;
  damageSummary: string;
  damagePercent?: number;
  reportedWindKmh?: number;
  reportedRainMm?: number;
  recoveryNotes?: string;
  source: DataOrigin; // synthetic_demo for seeded history, farmer_reported for user entry
}

export type DiaryEntryType =
  | "sowing"
  | "irrigation"
  | "fertilizer"
  | "spray"
  | "observation"
  | "damage"
  | "recovery"
  | "harvest";

export interface DiaryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: DiaryEntryType;
  title: string;
  details: string;
  inputUsed?: string; // Only when actually reported
  source: DataOrigin;
}

export interface NextActionItem {
  actionBn: string;
  dueDate: string; // YYYY-MM-DD
  reasonBn: string;
  category: "weather" | "crop_care" | "follow_up" | "preparedness";
}

export interface DailyForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationMm: number;
  precipitationProb: number;
  windSpeedMaxKmh: number;
  windGustMaxKmh: number;
  weatherCode: number;
  conditionBn: string;
}

export type WeatherRiskLevel = "none" | "watch" | "advisory" | "high";

export interface WeatherRiskFlag {
  id: string;
  level: WeatherRiskLevel;
  titleBn: string;
  detailBn: string;
  metricLabel: string;
}

export interface WeatherSnapshot {
  districtId: string;
  districtNameBn: string;
  fetchedAt: string;
  source: "open-meteo";
  isLiveVerified: true;
  current: {
    temperatureC: number;
    humidityPercent: number;
    precipitationMm: number;
    windSpeedKmh: number;
    windGustKmh: number;
    weatherCode: number;
    conditionBn: string;
  };
  daily: DailyForecast[];
  riskLevel: WeatherRiskLevel;
  hasLiveCycloneWarning: boolean;
  cycloneStatusBn: string;
  riskFlags: WeatherRiskFlag[];
}

export interface MemoryProvenanceItem {
  id: string;
  category: MemoryCategory;
  date: string;
  summary: string;
  rawText: string;
  originLabelBn: string;
  source: DataOrigin;
  geniffyMemoryId?: string;
}

export type VisionImageQuality = "good" | "fair" | "poor";
export type VisionConfidenceLevel = "low" | "medium" | "high";

/**
 * Farmer-reported image metadata & non-public reference stored in Geniffy
 * under origin: "farmer_reported". Never contains raw image bytes.
 */
export interface CropVisionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  capturedAt: string; // ISO timestamp
  crop: string;
  plot: string;
  farmerNote: string;
  imageRef: string; // Non-public opaque reference (mv_ref:<scanId>:<sha256_12>)
  sha256: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  comparedToScanId?: string;
  source: DataOrigin;
  analysis?: CropVisionAnalysis; // Merged on read from separate ai_advisory store
}

/**
 * AI-generated visual analysis stored separately under origin: "ai_advisory".
 */
export interface CropVisionAnalysis {
  scanId: string;
  analyzedAt: string;
  imageQuality: VisionImageQuality;
  imageQualityReasonBn: string;
  isHealthyClaimAllowed: boolean; // false whenever imageQuality === "poor"
  cropIdentificationBn: string | null; // null when image is insufficient
  visibleObservationsBn: string[];
  suspectedCausesBn: string[]; // Possible causes only — never definitive diagnosis
  confidence: VisionConfidenceLevel;
  confidenceReasonBn: string;
  followUpQuestionsBn: string[];
  expertInspectionAdviceBn: string;
  summaryBn: string;
  summaryEn: string;
  comparison?: {
    previousScanId: string;
    previousDate: string;
    originalPhotoAvailable: false;
    disclosureBn: string;
    disclosureEn: string;
    visualChangesBn: string;
    statusAssessment: "possible_improvement" | "possible_worsening" | "no_clear_change" | "inconclusive";
    statusNoteBn: string;
  };
}

export interface VisionRecalledContext {
  selectedPlot: string;
  briefingText: string;
  briefingUnavailable: boolean;
  listUnavailable: boolean;
  matchingSymptoms: CropSymptomRecord[];
  otherSymptoms: CropSymptomRecord[];
  matchingCyclones: CycloneDamageRecord[];
  otherCyclones: CycloneDamageRecord[];
  diaryEntries: DiaryEntry[];
}

export type GeniffyConnectionStatus =
  | "connected"
  | "error"
  | "not_configured";

export interface RegisteredFarmerSummary {
  farmerId: string;
  name: string;
  districtId: string;
  village: string;
  crop: string;
  plotName: string;
  createdAt: string;
  updatedAt: string;
}

export interface FarmMemoryBundle {
  farmerId: string;
  spaceName: string;
  geniffyConfigured: boolean;
  connectionStatus: GeniffyConnectionStatus;
  briefingText: string;
  briefingUnavailable?: boolean;
  listUnavailable?: boolean;
  profile: FarmerProfile | null;
  symptoms: CropSymptomRecord[];
  visionRecords?: CropVisionRecord[];
  cycloneRecords: CycloneDamageRecord[];
  diaryEntries: DiaryEntry[];
  pendingAction: NextActionItem | null;
  provenanceItems: MemoryProvenanceItem[];
  totalMemories: number;
  error?: string;
}

export interface AskMatiProvidedHistory {
  farmerId: string;
  farmerName: string | null;
  plotName: string | null;
  geniffyConfigured: boolean;
  retrievalError: string | null;
  briefingText: string;
  briefingUnavailable: boolean;
  listUnavailable: boolean;
  openSymptoms: CropSymptomRecord[];
  cycloneRecords: CycloneDamageRecord[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  nextAction?: NextActionItem | null;
  recalledBriefing?: string;
  briefingUnavailable?: boolean;
  providedHistory?: AskMatiProvidedHistory;
  weatherSummary?: string;
}

export interface CycloneChecklistItem {
  id: string;
  taskBn: string;
  whenBn: string;
  priority: "high" | "medium" | "low";
  basedOnBn: string;
}
