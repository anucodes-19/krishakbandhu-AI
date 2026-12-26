"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  RotateCcw,
  Trash2,
  Sparkles,
  AlertTriangle,
  Eye,
  HelpCircle,
  ShieldCheck,
  GitCompare,
  CheckCircle2,
  UserCheck,
  Lock,
  Languages,
  BrainCircuit,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { MatiMascot } from "./MatiMascot";
import { useFarm } from "./FarmProvider";
import type {
  CropSymptomRecord,
  CropVisionRecord,
  DiaryEntryType,
  VisionRecalledContext,
} from "@/lib/types";

const DIARY_TYPE_LABELS_BN: Record<DiaryEntryType, string> = {
  sowing: "রোপণ",
  irrigation: "সেচ",
  fertilizer: "সার",
  spray: "স্প্রে",
  observation: "পর্যবেক্ষণ",
  damage: "ক্ষতি",
  recovery: "পুনরুদ্ধার",
  harvest: "ফসল কাটা",
};

const SYMPTOM_STATUS_LABELS_BN: Record<CropSymptomRecord["status"], string> = {
  open: "চলমান",
  improved: "ভালো হয়েছে",
  same: "একই আছে",
  worsened: "খারাপ হয়েছে",
  resolved: "মিটে গেছে",
};

const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_CLIENT_BYTES = 4 * 1024 * 1024;

function qualityBadge(quality: "good" | "fair" | "poor") {
  if (quality === "good") {
    return {
      label: "ভালো ছবি",
      cls: "bg-sage text-forest border-leaf/40",
    };
  }
  if (quality === "fair") {
    return {
      label: "মোটামুটি ছবি",
      cls: "bg-harvest-soft text-harvest-dark border-harvest/50",
    };
  }
  return {
    label: "ছবি অস্পষ্ট / অপর্যাপ্ত",
    cls: "bg-red-50 text-gamcha border-gamcha/40",
  };
}

function confidenceBadge(conf: "low" | "medium" | "high") {
  if (conf === "high") return { label: "উচ্চ আত্মবিশ্বাস", cls: "bg-sage text-forest" };
  if (conf === "medium")
    return { label: "মাঝারি আত্মবিশ্বাস", cls: "bg-harvest-soft text-harvest-dark" };
  return { label: "কম আত্মবিশ্বাস", cls: "bg-red-50 text-gamcha" };
}

function statusLabel(
  status:
    | "possible_improvement"
    | "possible_worsening"
    | "no_clear_change"
    | "inconclusive",
) {
  switch (status) {
    case "possible_improvement":
      return "দৃশ্যমানভাবে উন্নতির ইঙ্গিত (নিশ্চিত নয়)";
    case "possible_worsening":
      return "দৃশ্যমানভাবে বাড়ার ইঙ্গিত (সতর্ক থাকুন)";
    case "no_clear_change":
      return "স্পষ্ট পরিবর্তন দেখা যায়নি";
    default:
      return "সিদ্ধান্ত নেওয়া যাচ্ছে না";
  }
}

export function MatiVisionPanel() {
  const { session, memory, configStatus, refreshMemory } = useFarm();
  const profile = memory?.profile;
  const savedScans = memory?.visionRecords ?? [];

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState(profile?.crop ?? "আমন ধান");
  const [plot, setPlot] = useState(profile?.plotName ?? "প্রধান জমি");
  const [farmerNote, setFarmerNote] = useState("");
  const [compareToScan, setCompareToScan] = useState<CropVisionRecord | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<CropVisionRecord | null>(null);
  const [recalledContextByScanId, setRecalledContextByScanId] = useState<
    Record<string, VisionRecalledContext>
  >({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [showEnglish, setShowEnglish] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (profile?.crop) setCrop(profile.crop);
    if (profile?.plotName) setPlot(profile.plotName);
  }, [profile?.crop, profile?.plotName]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChosen = (file: File | null | undefined) => {
    if (!file) return;
    setFeedback(null);

    const normalizedType = file.type.toLowerCase();
    if (normalizedType && !ALLOWED_TYPES.includes(normalizedType)) {
      setFeedback({
        type: "err",
        text: "শুধুমাত্র JPG, JPEG, PNG বা WEBP ছবি ব্যবহার করুন।",
      });
      return;
    }

    if (file.size > MAX_CLIENT_BYTES) {
      setFeedback({
        type: "err",
        text: "ছবির আকার ৪ এমবি-র বেশি। অনুগ্রহ করে ছোট আকারের ছবি বাছুন।",
      });
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || analyzing) return;
    if (!session) {
      setFeedback({
        type: "err",
        text: "ছবি পরীক্ষা ও সংরক্ষণের আগে অনুগ্রহ করে একজন কৃষক নির্বাচন করুন।",
      });
      return;
    }

    setAnalyzing(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("image", selectedFile);
      formData.append("crop", crop.trim() || profile?.crop || "অনির্ধারিত ফসল");
      formData.append("plot", plot.trim() || profile?.plotName || "প্রধান জমি");
      formData.append("farmerNote", farmerNote.trim());
      if (compareToScan) {
        formData.append("compareToScanId", compareToScan.id);
      }

      const res = await fetch("/api/mati-vision", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        record?: CropVisionRecord;
        savedToGeniffy?: boolean;
        saveError?: string;
        briefingUnavailable?: boolean;
        listUnavailable?: boolean;
        recalledContext?: VisionRecalledContext;
        error?: string;
      };

      if (!res.ok || !data.record) {
        setFeedback({
          type: "err",
          text: data.error ?? "ছবি বিশ্লেষণ করা যায়নি। আবার চেষ্টা করুন।",
        });
        return;
      }

      setLatestResult(data.record);
      if (data.recalledContext) {
        const ctx = data.recalledContext;
        const scanId = data.record.id;
        setRecalledContextByScanId((prev) => ({ ...prev, [scanId]: ctx }));
      }
      setExpandedHistoryId(null);
      setFarmerNote("");
      clearImage();
      setCompareToScan(null);

      if (data.saveError) {
        setFeedback({ type: "warn", text: data.saveError });
      } else {
        const briefingNote = data.briefingUnavailable
          ? " (দ্রষ্টব্য: এই মুহূর্তে পূর্ববর্তী Geniffy ব্রিফিং পড়া যায়নি।)"
          : "";
        setFeedback({
          type: "ok",
          text: `বিশ্লেষণ সম্পন্ন হয়েছে! মূল ছবি সংরক্ষণ না করে শুধু মেটাডেটা ও এআই পর্যবেক্ষণ আলাদাভাবে Geniffy-তে রাখা হয়েছে।${briefingNote}`,
        });
      }

      await refreshMemory();
    } catch {
      setFeedback({
        type: "err",
        text: "নেটওয়ার্ক সমস্যা — ছবি বিশ্লেষণ করা যায়নি।",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDeleteScan = async (scanId: string) => {
    setDeletingId(scanId);
    setFeedback(null);
    try {
      const res = await fetch("/api/mati-vision", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error ?? "ছবির রেকর্ড মুছে ফেলা যায়নি।",
        });
        return;
      }
      if (latestResult?.id === scanId) setLatestResult(null);
      if (expandedHistoryId === scanId) setExpandedHistoryId(null);
      setRecalledContextByScanId((prev) => {
        if (!(scanId in prev)) return prev;
        const next = { ...prev };
        delete next[scanId];
        return next;
      });
      if (compareToScan?.id === scanId) setCompareToScan(null);
      await refreshMemory();
      setFeedback({
        type: "ok",
        text: "ছবির রেকর্ড ও এআই বিশ্লেষণ আপনার Geniffy স্মৃতি থেকে মুছে ফেলা হয়েছে।",
      });
    } catch {
      setFeedback({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    } finally {
      setDeletingId(null);
    }
  };

  const activeAnalysis = latestResult?.analysis;

  return (
    <div className="space-y-5">
      {/* Banner */}
      <section className="rounded-2xl border border-sage-border bg-cream-card p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <MatiMascot mood={analyzing ? "thinking" : "care"} size={76} />
        <div className="flex-1">
          <h1 className="text-xl sm:text-2xl font-bold text-forest flex items-center gap-2">
            <Camera className="h-5 w-5 text-leaf" />
            মাটি ভিশন — ফসলের স্বাস্থ্য পরীক্ষা
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-relaxed">
            ফোনের ক্যামেরায় আক্রান্ত পাতা বা গাছের ছবি তুলুন অথবা গ্যালারি থেকে দিন। মাটি ছবিতে কী দেখা যাচ্ছে তা সহজ বাংলায় আলাদা করে জানাবে।
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-sage text-forest px-2.5 py-0.5 font-medium">
              <Lock className="h-3 w-3 text-leaf" />
              মূল ছবি সংরক্ষণ করা হয় না (অস্থায়ী বিশ্লেষণ)
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-harvest-soft text-harvest-dark px-2.5 py-0.5 font-medium">
              <ShieldCheck className="h-3 w-3" />
              নিশ্চিত রোগ নির্ণয় বা রাসায়নিক ওষুধের ডোজ নয়
            </span>
          </div>
        </div>
      </section>

      {configStatus && !configStatus.geminiConfigured && (
        <div className="rounded-xl border border-harvest/60 bg-harvest-soft px-4 py-3 text-xs text-ink">
          Gemini API key কনফিগার করা নেই। ছবির বিশ্লেষণের জন্য <code>.env.local</code>-এ <code>GEMINI_API_KEY</code> যোগ করুন।
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2 ${
            feedback.type === "ok"
              ? "bg-sage border border-leaf/40 text-forest"
              : feedback.type === "warn"
                ? "bg-harvest-soft border border-harvest/70 text-ink"
                : "bg-red-50 border border-gamcha/40 text-gamcha"
          }`}
        >
          {feedback.type === "ok" && (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-leaf" />
          )}
          {feedback.type === "warn" && (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-harvest-dark" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Grid: Upload Form + Analysis Output */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Upload Card */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-2 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-4 h-fit"
        >
          <h2 className="text-base font-bold text-forest">
            ছবি তুলুন বা আপলোড করুন
          </h2>

          {/* Follow-up comparison indicator */}
          {compareToScan && (
            <div className="rounded-xl border border-leaf/50 bg-sage/60 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-forest flex items-center gap-1">
                  <GitCompare className="h-3.5 w-3.5 text-leaf" />
                  আগের পর্যবেক্ষণের সাথে ফলো-আপ তুলনা
                </span>
                <button
                  type="button"
                  onClick={() => setCompareToScan(null)}
                  className="text-[11px] font-semibold text-gamcha hover:underline cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
              <p className="text-ink">
                তারিখ: {compareToScan.date} • {compareToScan.crop} ({compareToScan.plot})
              </p>
              <p className="text-[11px] text-ink-muted">
                মূল ছবি সংরক্ষিত নেই — তাই নতুন ছবির সাথে আগের সংরক্ষিত এআই পর্যবেক্ষণ তুলনা করা হবে।
              </p>
            </div>
          )}

          {/* Hidden native inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChosen(e.target.files?.[0])}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFileChosen(e.target.files?.[0])}
          />

          {/* Photo preview OR 2 big accessible buttons */}
          {previewUrl ? (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden border border-sage-border bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="আপলোড করা ফসলের ছবির প্রিভিউ"
                  className="w-full max-h-64 object-contain bg-cream/60"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-leaf/40 bg-sage/60 hover:bg-sage py-2 text-xs font-semibold text-forest cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  আবার তুলুন
                </button>
                <button
                  type="button"
                  onClick={clearImage}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-gamcha/30 bg-red-50/70 hover:bg-red-50 py-2 text-xs font-semibold text-gamcha cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ছবি মুছুন
                </button>
              </div>
              {selectedFile && (
                <p className="text-[11px] text-ink-muted text-center">
                  ফাইল: {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-leaf bg-sage/50 hover:bg-sage px-4 py-6 text-forest transition cursor-pointer"
              >
                <Camera className="h-8 w-8 text-leaf" />
                <span className="text-sm font-bold">ক্যামেরা দিয়ে ছবি তুলুন</span>
                <span className="text-[11px] text-ink-muted">
                  মোবাইল ফোনে সরাসরি ছবি তুলুন
                </span>
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cream-border bg-white hover:border-leaf px-4 py-5 text-forest transition cursor-pointer"
              >
                <ImagePlus className="h-7 w-7 text-harvest-dark" />
                <span className="text-sm font-bold">গ্যালারি থেকে ছবি বাছুন</span>
                <span className="text-[11px] text-ink-muted">
                  JPG, JPEG, PNG বা WEBP (সর্বোচ্চ ৪ MB)
                </span>
              </button>
            </div>
          )}

          {/* Simple Bengali photo tips */}
          <div className="rounded-xl bg-cream border border-cream-border p-3 text-[11px] text-ink-muted space-y-1">
            <p className="font-bold text-forest">ভালো ছবির সহজ টিপস:</p>
            <p>• দিনের পরিষ্কার আলোয় আক্রান্ত পাতার কাছ থেকে ছবি তুলুন।</p>
            <p>• হাত স্থির রাখুন যাতে ছবি ঝাপসা না হয়।</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-forest">ফসল</span>
              <input
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                placeholder="যেমন: আমন ধান"
                className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-forest">জমির নাম</span>
              <input
                value={plot}
                onChange={(e) => setPlot(e.target.value)}
                placeholder="যেমন: পূর্ব পাড়ার জমি"
                className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-forest">
              আপনার মন্তব্য (ঐচ্ছিক — শুধু যা নিজে দেখেছেন)
            </span>
            <textarea
              rows={2}
              value={farmerNote}
              onChange={(e) => setFarmerNote(e.target.value)}
              placeholder="যেমন: ৩ দিন ধরে পাতার ডগা হলদে হচ্ছে..."
              className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </label>

          <button
            type="submit"
            disabled={!selectedFile || analyzing}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest hover:bg-leaf text-white py-3 text-sm font-bold transition disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-harvest" />
            {analyzing ? "মাটি ছবি পরীক্ষা করছে..." : "ছবি পরীক্ষা করুন"}
          </button>
        </form>

        {/* Analysis Result Panel */}
        <div className="lg:col-span-3 space-y-4">
          {analyzing && (
            <div className="rounded-2xl border border-sage-border bg-sage/50 p-8 flex flex-col items-center text-center gap-3">
              <MatiMascot mood="thinking" size={84} />
              <p className="text-sm font-bold text-forest">
                মাটি আপনার ফসলের ছবি মন দিয়ে দেখছে...
              </p>
              <p className="text-xs text-ink-muted">
                আপনার আগের Geniffy স্মৃতি ও লাইভ আবহাওয়াও মিলিয়ে নেওয়া হচ্ছে।
              </p>
            </div>
          )}

          {!analyzing && activeAnalysis && latestResult && (
            <section className="rounded-2xl border border-sage-border bg-cream-card p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MatiMascot
                    mood={activeAnalysis.imageQuality === "poor" ? "alert" : "remember"}
                    size={54}
                  />
                  <div>
                    <h2 className="text-lg font-bold text-forest">
                      পরীক্ষার ফলাফল (এআই পর্যবেক্ষণ)
                    </h2>
                    <p className="text-[11px] text-ink-muted">
                      {latestResult.date} • {latestResult.crop} ({latestResult.plot})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEnglish((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-cream-border bg-white px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-sage cursor-pointer"
                >
                  <Languages className="h-3.5 w-3.5" />
                  {showEnglish ? "ইংরেজি লুকান" : "English দেখুন"}
                </button>
              </div>

              {/* Status badges */}
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                <span
                  className={`rounded-full border px-2.5 py-1 ${qualityBadge(activeAnalysis.imageQuality).cls}`}
                >
                  {qualityBadge(activeAnalysis.imageQuality).label}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 ${confidenceBadge(activeAnalysis.confidence).cls}`}
                >
                  {confidenceBadge(activeAnalysis.confidence).label}
                </span>
                {activeAnalysis.cropIdentificationBn && (
                  <span className="rounded-full bg-forest text-cream px-2.5 py-1">
                    সম্ভাব্য ফসল: {activeAnalysis.cropIdentificationBn}
                  </span>
                )}
                <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-1">
                  এআই পরামর্শ (AI Advisory)
                </span>
              </div>

              {/* Poor image quality warning — NEVER claim healthy */}
              {activeAnalysis.imageQuality === "poor" && (
                <div className="rounded-xl border border-gamcha/40 bg-red-50 p-3.5 text-xs text-ink flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 text-gamcha shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-gamcha">
                      এই অস্পষ্ট ছবিকে সুস্থ ফসল হিসেবে ধরা যাবে না
                    </p>
                    <p className="mt-1">{activeAnalysis.imageQualityReasonBn}</p>
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className="rounded-xl bg-white border border-cream-border p-4 text-sm leading-relaxed text-ink space-y-2">
                <p className="font-medium">{activeAnalysis.summaryBn}</p>
                {showEnglish && (
                  <p className="text-xs text-ink-muted border-t border-cream-border pt-2">
                    {activeAnalysis.summaryEn}
                  </p>
                )}
              </div>

              {/* Follow-up comparison disclosure */}
              {activeAnalysis.comparison && (
                <div className="rounded-xl border border-leaf/40 bg-sage/50 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-forest flex items-center gap-1.5">
                      <GitCompare className="h-4 w-4 text-leaf" />
                      আগের স্ক্যান ({activeAnalysis.comparison.previousDate})-এর সাথে তুলনা
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-forest">
                      {statusLabel(activeAnalysis.comparison.statusAssessment)}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-harvest-dark bg-harvest-soft rounded-lg px-2.5 py-1.5">
                    {activeAnalysis.comparison.disclosureBn}
                  </p>
                  {showEnglish && (
                    <p className="text-[11px] text-ink-muted">
                      {activeAnalysis.comparison.disclosureEn}
                    </p>
                  )}
                  <p className="text-ink text-sm">
                    {activeAnalysis.comparison.visualChangesBn}
                  </p>
                  <p className="text-ink-muted">
                    {activeAnalysis.comparison.statusNoteBn}
                  </p>
                </div>
              )}

              {/* Separated Visible Observations vs Suspected Causes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-sage-border bg-white p-3.5 space-y-2">
                  <h3 className="text-xs font-bold text-forest flex items-center gap-1.5">
                    <Eye className="h-4 w-4 text-leaf" />
                    ছবিতে যা দেখা গেছে (দৃশ্যমান পর্যবেক্ষণ)
                  </h3>
                  <ul className="list-disc list-inside space-y-1 text-xs text-ink">
                    {activeAnalysis.visibleObservationsBn.map((obs, i) => (
                      <li key={i}>{obs}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-harvest/60 bg-harvest-soft/45 p-3.5 space-y-2">
                  <h3 className="text-xs font-bold text-harvest-dark flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" />
                    সম্ভাব্য কারণ (নিশ্চিত রোগ নির্ণয় নয়)
                  </h3>
                  {activeAnalysis.suspectedCausesBn.length > 0 ? (
                    <ul className="list-disc list-inside space-y-1 text-xs text-ink">
                      {activeAnalysis.suspectedCausesBn.map((cause, i) => (
                        <li key={i}>{cause}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-muted">
                      ছবির মান পর্যাপ্ত না হওয়ায় কোনো সম্ভাব্য কারণ উল্লেখ করা হয়নি।
                    </p>
                  )}
                </div>
              </div>

              {/* Confidence Explanation */}
              <p className="text-xs text-ink-muted">
                <strong className="text-forest">আত্মবিশ্বাসের ব্যাখ্যা:</strong>{" "}
                {activeAnalysis.confidenceReasonBn}
              </p>

              {/* Follow-up questions */}
              {activeAnalysis.followUpQuestionsBn.length > 0 && (
                <div className="rounded-xl bg-cream border border-cream-border p-3.5 space-y-1.5 text-xs">
                  <p className="font-bold text-forest flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4 text-leaf" />
                    আরও পরিষ্কার বুঝতে মাটির প্রশ্ন:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-ink">
                    {activeAnalysis.followUpQuestionsBn.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Expert Inspection Advice */}
              <div className="rounded-xl border border-forest/20 bg-sage/40 p-3.5 text-xs text-ink flex items-start gap-2.5">
                <UserCheck className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                <div>
                  <strong className="text-forest">কখন বিশেষজ্ঞকে দেখাবেন:</strong>{" "}
                  {activeAnalysis.expertInspectionAdviceBn}
                </div>
              </div>

              {/* Collapsible Geniffy & Structured Farm History Provenance Drawer */}
              {recalledContextByScanId[latestResult.id] && (() => {
                const ctx = recalledContextByScanId[latestResult.id];
                const isExpanded = expandedHistoryId === latestResult.id;
                const matchedCount =
                  ctx.matchingSymptoms.length + ctx.matchingCyclones.length;
                const otherCount =
                  ctx.otherSymptoms.length + ctx.otherCyclones.length;
                return (
                  <div className="border-t border-cream-border pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryId((prev) =>
                          prev === latestResult.id ? null : latestResult.id,
                        )
                      }
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf hover:underline cursor-pointer"
                    >
                      <BrainCircuit className="h-3.5 w-3.5" />
                      ব্যবহৃত খামারের ইতিহাস ও Geniffy স্মৃতি দেখুন (জমির সাথে মিল: {matchedCount}, ডায়েরি: {ctx.diaryEntries.length})
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-2.5 rounded-xl border border-cream-border bg-white p-3.5 space-y-3 text-xs">
                        <p className="text-[11px] text-ink-muted">
                          নির্বাচিত জমি: <strong className="text-forest">{ctx.selectedPlot}</strong> — শুধু হুবহু মিল থাকা লক্ষণ ও ঘূর্ণিঝড় রেকর্ডকেই এই জমির ইতিহাস হিসেবে ধরা হয়েছে।
                        </p>

                        {/* Matching plot records */}
                        <div className="space-y-1.5">
                          <p className="font-bold text-forest">
                            এই জমির সঙ্গে মিল থাকা রেকর্ড ({matchedCount})
                          </p>
                          {matchedCount === 0 ? (
                            <p className="text-[11px] text-ink-muted">
                              এই জমির নামে কোনো লক্ষণ বা ঘূর্ণিঝড় রেকর্ড পাওয়া যায়নি।
                            </p>
                          ) : (
                            <ul className="space-y-1.5">
                              {ctx.matchingSymptoms.map((s) => (
                                <li
                                  key={s.id}
                                  className="rounded-lg border border-sage-border bg-sage/40 p-2 text-[11px] text-ink"
                                >
                                  <span className="font-semibold text-forest">
                                    লক্ষণ • {s.date} ({SYMPTOM_STATUS_LABELS_BN[s.status]})
                                  </span>
                                  {s.source === "synthetic_demo" && (
                                    <span className="ml-1.5 rounded-full bg-harvest-soft text-harvest-dark px-1.5 py-0.5 text-[10px] font-semibold">
                                      নমুনা
                                    </span>
                                  )}
                                  <p className="mt-0.5">{s.symptom}</p>
                                  <p className="text-ink-muted mt-0.5">
                                    চিকিৎসা: {s.reportedTreatment || "কিছু নথিভুক্ত নয়"}
                                  </p>
                                </li>
                              ))}
                              {ctx.matchingCyclones.map((c) => (
                                <li
                                  key={c.id}
                                  className="rounded-lg border border-harvest/50 bg-harvest-soft/45 p-2 text-[11px] text-ink"
                                >
                                  <span className="font-semibold text-harvest-dark">
                                    ঘূর্ণিঝড় • {c.date} — {c.eventName}
                                  </span>
                                  {c.source === "synthetic_demo" && (
                                    <span className="ml-1.5 rounded-full bg-white text-harvest-dark px-1.5 py-0.5 text-[10px] font-semibold">
                                      নমুনা ঐতিহাসিক
                                    </span>
                                  )}
                                  <p className="mt-0.5">{c.damageSummary}</p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* Other plot records kept separate */}
                        {otherCount > 0 && (
                          <div className="space-y-1.5">
                            <p className="font-bold text-ink-muted">
                              অন্যান্য জমির রেকর্ড ({otherCount})
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              এগুলো আলাদা জমির রেকর্ড — নির্বাচিত জমির সমস্যা হিসেবে ধরা হয়নি।
                            </p>
                            <ul className="space-y-1">
                              {ctx.otherSymptoms.map((s) => (
                                <li
                                  key={s.id}
                                  className="rounded-lg border border-cream-border bg-cream/60 p-2 text-[11px] text-ink-muted"
                                >
                                  লক্ষণ • {s.date} • জমি: {s.plot} — {s.symptom}
                                  {s.source === "synthetic_demo" ? " [নমুনা]" : ""}
                                </li>
                              ))}
                              {ctx.otherCyclones.map((c) => (
                                <li
                                  key={c.id}
                                  className="rounded-lg border border-cream-border bg-cream/60 p-2 text-[11px] text-ink-muted"
                                >
                                  ঘূর্ণিঝড় • {c.date} • জমি: {c.plot} — {c.eventName}: {c.damageSummary}
                                  {c.source === "synthetic_demo" ? " [নমুনা]" : ""}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Farm diary entries (no plot field) */}
                        <div className="space-y-1.5">
                          <p className="font-bold text-forest">
                            ফসলের ডায়েরি ({ctx.diaryEntries.length})
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            ডায়েরিতে আলাদা জমির নাম সংরক্ষিত থাকে না — এটি সাধারণ খামার ইতিহাস হিসেবে পাঠানো হয়েছে।
                          </p>
                          {ctx.diaryEntries.length === 0 ? (
                            <p className="text-[11px] text-ink-muted">
                              কোনো ডায়েরি এন্ট্রি সংরক্ষিত নেই।
                            </p>
                          ) : (
                            <ul className="space-y-1">
                              {ctx.diaryEntries.map((d) => (
                                <li
                                  key={d.id}
                                  className="rounded-lg border border-cream-border bg-cream/50 p-2 text-[11px] text-ink"
                                >
                                  <span className="font-semibold text-forest">
                                    {d.date} • {DIARY_TYPE_LABELS_BN[d.type]} — {d.title}
                                  </span>
                                  {d.source === "synthetic_demo" && (
                                    <span className="ml-1.5 rounded-full bg-harvest-soft text-harvest-dark px-1.5 py-0.5 text-[10px] font-semibold">
                                      নমুনা
                                    </span>
                                  )}
                                  <p className="text-ink-muted mt-0.5">{d.details}</p>
                                  {d.inputUsed && (
                                    <p className="text-ink-muted">
                                      উপকরণ: {d.inputUsed}
                                    </p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* Geniffy briefing */}
                        <div className="space-y-1">
                          <p className="font-bold text-forest">
                            Geniffy <code>briefing()</code> সারাংশ
                          </p>
                          <pre className="rounded-lg bg-cream/60 border border-cream-border p-2.5 text-[11px] text-ink-muted whitespace-pre-wrap font-sans max-h-40 overflow-y-auto">
                            {ctx.briefingUnavailable
                              ? "Geniffy ব্রিফিং এই মুহূর্তে লোড করা যায়নি (সংযোগ/সার্ভার ত্রুটি) — এটি খালি মেমোরি স্পেস নয়।"
                              : ctx.briefingText || "(এই স্পেসে এখনও কোনো পূর্ববর্তী স্মৃতি ছিল না।)"}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>
          )}

          {/* Saved Image Records (Metadata + Separated AI Analysis) */}
          <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3">
            <h2 className="text-base font-bold text-forest">
              সংরক্ষিত ছবি পরীক্ষার রেকর্ড ({savedScans.length})
            </h2>
            <p className="text-[11px] text-ink-muted">
              গোপনীয়তার জন্য মূল ছবি রাখা হয়নি — শুধু তারিখ, জমির তথ্য, রেফারেন্স কোড ও এআই পর্যবেক্ষণ সংরক্ষিত আছে।
            </p>

            {savedScans.length === 0 ? (
              <p className="text-xs text-ink-muted py-4">
                এখনও কোনো ফসলের ছবি পরীক্ষা করা হয়নি। উপরের বা পাশের বোতাম দিয়ে প্রথম ছবি তুলুন।
              </p>
            ) : (
              <div className="space-y-3">
                {savedScans.map((rec) => {
                  const qb = rec.analysis
                    ? qualityBadge(rec.analysis.imageQuality)
                    : null;
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-cream-border bg-white p-4 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-forest">
                            {rec.crop} • {rec.plot}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {rec.date} • রেফারেন্স: <code>{rec.imageRef}</code> ({Math.max(1, Math.round(rec.sizeBytes / 1024))} KB)
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {qb && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${qb.cls}`}
                            >
                              {qb.label}
                            </span>
                          )}
                          <span className="rounded-full bg-sage text-forest px-2 py-0.5 text-[10px] font-semibold">
                            মূল ছবি অসংরক্ষিত
                          </span>
                        </div>
                      </div>

                      {rec.farmerNote && (
                        <p className="text-ink">
                          <strong className="text-forest">কৃষকের মন্তব্য:</strong>{" "}
                          {rec.farmerNote}
                        </p>
                      )}

                      {rec.analysis && (
                        <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-2.5 text-ink">
                          <strong className="text-amber-900">
                            এআই পর্যবেক্ষণ:
                          </strong>{" "}
                          {rec.analysis.summaryBn}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareToScan(rec);
                            setCrop(rec.crop);
                            setPlot(rec.plot);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-leaf/40 bg-sage/50 hover:bg-sage px-2.5 py-1.5 text-[11px] font-semibold text-forest cursor-pointer"
                        >
                          <GitCompare className="h-3.5 w-3.5" />
                          ফলো-আপ ছবি তুলনা করুন
                        </button>
                        <button
                          type="button"
                          onClick={() => setLatestResult(rec)}
                          className="rounded-lg border border-cream-border hover:bg-cream px-2.5 py-1.5 text-[11px] font-medium text-ink cursor-pointer"
                        >
                          বিস্তারিত দেখুন
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === rec.id}
                          onClick={() => void handleDeleteScan(rec.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gamcha/30 hover:bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-gamcha cursor-pointer disabled:opacity-50 ml-auto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          মুছুন
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
