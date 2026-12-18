import crypto from "crypto";
import type {
  CropVisionAnalysis,
  VisionConfidenceLevel,
  VisionImageQuality,
} from "./types";

export const MAX_VISION_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB (fits safely inside Vercel 4.5 MB limit)
export const ALLOWED_VISION_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedVisionMimeType = (typeof ALLOWED_VISION_MIME_TYPES)[number];

export interface ValidatedVisionImage {
  ok: true;
  mimeType: AllowedVisionMimeType;
  sizeBytes: number;
  sha256: string;
  imageRef: string;
  base64: string;
}

export interface RejectedVisionImage {
  ok: false;
  code: "empty" | "too_large" | "unsupported_type" | "invalid_signature";
  errorBn: string;
}

/**
 * Inspects actual binary magic bytes so renamed/spoofed files cannot bypass MIME checks.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array,
): AllowedVisionMimeType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  const isRiff =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;
  const isWebp =
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  if (isRiff && isWebp) {
    return "image/webp";
  }

  return null;
}

export function validateVisionUpload(params: {
  bytes: Uint8Array;
  declaredMimeType?: string;
  scanId: string;
}): ValidatedVisionImage | RejectedVisionImage {
  const { bytes, declaredMimeType, scanId } = params;

  if (!bytes || bytes.length === 0) {
    return {
      ok: false,
      code: "empty",
      errorBn: "কোনো ছবি পাওয়া যায়নি। অনুগ্রহ করে একটি ফসলের ছবি বাছুন।",
    };
  }

  if (bytes.length > MAX_VISION_IMAGE_BYTES) {
    return {
      ok: false,
      code: "too_large",
      errorBn:
        "ছবির আকার ৪ এমবি-র বেশি। অনুগ্রহ করে ছোট আকারের JPG, PNG বা WEBP ছবি আপলোড করুন।",
    };
  }

  const normalizedDeclared = (declaredMimeType ?? "").toLowerCase().trim();
  const effectiveDeclared =
    normalizedDeclared === "image/jpg" ? "image/jpeg" : normalizedDeclared;

  if (
    effectiveDeclared &&
    !(ALLOWED_VISION_MIME_TYPES as readonly string[]).includes(effectiveDeclared)
  ) {
    return {
      ok: false,
      code: "unsupported_type",
      errorBn:
        "এই ফাইল ফরম্যাটটি সমর্থিত নয়। শুধুমাত্র JPG, JPEG, PNG বা WEBP ছবি ব্যবহার করুন।",
    };
  }

  const sniffed = detectImageMimeFromBytes(bytes);
  if (!sniffed) {
    return {
      ok: false,
      code: "invalid_signature",
      errorBn:
        "ফাইলটি বৈধ JPG, PNG বা WEBP ছবি নয়। অন্য একটি পরিষ্কার ছবি আপলোড করুন।",
    };
  }

  const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  const imageRef = `mv_ref:${scanId}:${sha256.slice(0, 12)}`;

  return {
    ok: true,
    mimeType: sniffed,
    sizeBytes: bytes.length,
    sha256,
    imageRef,
    base64: Buffer.from(bytes).toString("base64"),
  };
}

export interface RawVisionModelOutput {
  imageQuality?: string;
  imageQualityReasonBn?: string;
  cropIdentificationBn?: string | null;
  visibleObservationsBn?: unknown;
  suspectedCausesBn?: unknown;
  confidence?: string;
  confidenceReasonBn?: string;
  followUpQuestionsBn?: unknown;
  expertInspectionAdviceBn?: string;
  summaryBn?: string;
  summaryEn?: string;
  comparison?: {
    visualChangesBn?: string;
    statusAssessment?: string;
    statusNoteBn?: string;
  } | null;
}

const DEFAULT_EXPERT_ADVICE_BN =
  "নিশ্চিত সিদ্ধান্তের জন্য আক্রান্ত পাতা বা গাছের অংশ নিয়ে স্থানীয় ব্লক কৃষি আধিকারিক অথবা কৃষি বিজ্ঞান কেন্দ্রে (KVK) যোগাযোগ করুন।";

export const ORIGINAL_PHOTO_UNAVAILABLE_BN =
  "দ্রষ্টব্য: আগের মূল ছবিটি গোপনীয়তার কারণে সংরক্ষণ করা হয়নি, তাই সরাসরি দুই ছবির পাশাপাশি তুলনা সম্ভব নয়। এই তুলনা শুধুমাত্র আগের সংরক্ষিত এআই পর্যবেক্ষণ ও নতুন ছবির ভিত্তিতে তৈরি।";

export const ORIGINAL_PHOTO_UNAVAILABLE_EN =
  "Note: The original photograph is not stored for privacy, so direct side-by-side image comparison is unavailable. This comparison compares previously saved AI visual observations with the new photograph.";

function cleanStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === "string")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

/**
 * Normalizes Gemini output and enforces strict safety guardrails:
 * - Never allow poor-quality images to be reported as healthy or high-confidence.
 * - Always attach transparent original-photo-unavailable disclosure on comparisons.
 */
export function normalizeVisionAnalysis(params: {
  scanId: string;
  raw: RawVisionModelOutput;
  previousRecord?: { id: string; date: string } | null;
}): CropVisionAnalysis {
  const { scanId, raw, previousRecord } = params;

  const qRaw = (raw.imageQuality ?? "fair").toLowerCase().trim();
  const imageQuality: VisionImageQuality =
    qRaw === "good" || qRaw === "poor" ? qRaw : "fair";

  const confRaw = (raw.confidence ?? "low").toLowerCase().trim();
  let confidence: VisionConfidenceLevel =
    confRaw === "high" || confRaw === "medium" ? confRaw : "low";

  // Safety rule: poor image quality MUST cap confidence to low and never claim healthy.
  const isHealthyClaimAllowed = imageQuality !== "poor";
  if (imageQuality === "poor") {
    confidence = "low";
  }

  const followUpQuestionsBn = cleanStringArray(raw.followUpQuestionsBn);
  if (imageQuality === "poor" && followUpQuestionsBn.length === 0) {
    followUpQuestionsBn.push(
      "দিনের পরিষ্কার আলোয় আক্রান্ত পাতার কাছ থেকে একটি ঝকঝকে ছবি আবার তুলতে পারবেন কি?",
    );
  }

  const suspectedCausesBn =
    imageQuality === "poor"
      ? []
      : cleanStringArray(raw.suspectedCausesBn);

  const visibleObservationsBn = cleanStringArray(raw.visibleObservationsBn);
  if (visibleObservationsBn.length === 0) {
    visibleObservationsBn.push(
      imageQuality === "poor"
        ? "ছবিটি অস্পষ্ট বা পর্যাপ্ত আলো না থাকায় লক্ষণ পরিষ্কারভাবে দেখা যায়নি।"
        : "ছবি থেকে সুস্পষ্ট কোনো অতিরিক্ত লক্ষণ নিশ্চিতভাবে শনাক্ত করা যায়নি।",
    );
  }

  let comparison: CropVisionAnalysis["comparison"];
  if (previousRecord) {
    const assessRaw = (raw.comparison?.statusAssessment ?? "inconclusive")
      .toLowerCase()
      .trim();
    const statusAssessment =
      assessRaw === "possible_improvement" ||
      assessRaw === "possible_worsening" ||
      assessRaw === "no_clear_change"
        ? assessRaw
        : "inconclusive";

    comparison = {
      previousScanId: previousRecord.id,
      previousDate: previousRecord.date,
      originalPhotoAvailable: false,
      disclosureBn: ORIGINAL_PHOTO_UNAVAILABLE_BN,
      disclosureEn: ORIGINAL_PHOTO_UNAVAILABLE_EN,
      visualChangesBn:
        raw.comparison?.visualChangesBn?.trim() ||
        (imageQuality === "poor"
          ? "নতুন ছবিটির মান পর্যাপ্ত না হওয়ায় আগের পর্যবেক্ষণের সঙ্গে নির্ভরযোগ্য তুলনা সম্ভব নয়।"
          : "আগের লিখিত এআই পর্যবেক্ষণের সঙ্গে নতুন ছবির দৃশ্যমান মিল-অমিল নিচে উল্লেখ করা হলো।"),
      statusAssessment:
        imageQuality === "poor" ? "inconclusive" : statusAssessment,
      statusNoteBn:
        raw.comparison?.statusNoteBn?.trim() ||
        "এটি শুধুমাত্র দৃশ্যমান পরিবর্তনের ধারণা — নিশ্চিত উন্নতি বা অবনতি জানতে মাঠে সরাসরি পর্যবেক্ষণ ও প্রয়োজনে বিশেষজ্ঞের পরামর্শ নিন।",
    };
  }

  return {
    scanId,
    analyzedAt: new Date().toISOString(),
    imageQuality,
    imageQualityReasonBn:
      raw.imageQualityReasonBn?.trim() ||
      (imageQuality === "poor"
        ? "ছবিটি ঝাপসা, অন্ধকার অথবা পাতা খুব দূরে থাকায় বিশ্লেষণ সীমিত।"
        : imageQuality === "good"
          ? "ছবির আলো ও স্পষ্টতা পর্যবেক্ষণের জন্য যথেষ্ট ভালো।"
          : "ছবিটি মোটামুটি পরিষ্কার, তবে কাছের আরেকটি ছবি আরও সহায়ক হবে।"),
    isHealthyClaimAllowed,
    cropIdentificationBn:
      typeof raw.cropIdentificationBn === "string" &&
      raw.cropIdentificationBn.trim()
        ? raw.cropIdentificationBn.trim()
        : null,
    visibleObservationsBn,
    suspectedCausesBn,
    confidence,
    confidenceReasonBn:
      raw.confidenceReasonBn?.trim() ||
      (imageQuality === "poor"
        ? "ছবির মান পর্যাপ্ত না হওয়ায় আত্মবিশ্বাসের মাত্রা কম রাখা হয়েছে; এটিকে সুস্থ গাছ ধরে নেওয়া যাবে না।"
        : "ছবিতে দৃশ্যমান লক্ষণের স্পষ্টতার ভিত্তিতে এই মাত্রা নির্ধারণ করা হয়েছে।"),
    followUpQuestionsBn,
    expertInspectionAdviceBn:
      raw.expertInspectionAdviceBn?.trim() || DEFAULT_EXPERT_ADVICE_BN,
    summaryBn:
      raw.summaryBn?.trim() ||
      (imageQuality === "poor"
        ? "এই ছবি থেকে গাছের স্বাস্থ্য নিশ্চিতভাবে বলা যাচ্ছে না। দিনের আলোয় পাতার কাছ থেকে আরেকটি পরিষ্কার ছবি তুলুন।"
        : "দৃশ্যমান লক্ষণগুলো নিচে আলাদাভাবে দেখানো হলো। নিশ্চিত রোগ নির্ণয়ের জন্য বিশেষজ্ঞের পরামর্শ নিন।"),
    summaryEn:
      raw.summaryEn?.trim() ||
      (imageQuality === "poor"
        ? "The image quality is insufficient to assess crop health. Please take a clearer photo in daylight."
        : "Visible observations and possible causes are listed separately below. Consult a local agriculture expert for confirmation."),
    comparison,
  };
}
