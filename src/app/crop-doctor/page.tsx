"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Stethoscope,
  PlusCircle,
  CalendarClock,
  ThumbsUp,
  Minus,
  ThumbsDown,
  AlertCircle,
  CheckCircle2,
  Camera,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { useFarm } from "@/components/FarmProvider";
import { getTodayIso, addDaysIso } from "@/lib/dates";
import type { CropSymptomRecord } from "@/lib/types";

export default function CropDoctorPage() {
  return (
    <AppShell>
      <CropDoctorContent />
    </AppShell>
  );
}

function CropDoctorContent() {
  const { memory, refreshMemory, configStatus } = useFarm();
  const profile = memory?.profile;
  const symptoms = memory?.symptoms ?? [];

  const [date, setDate] = useState(getTodayIso());
  const [crop, setCrop] = useState(profile?.crop ?? "আমন ধান");
  const [plot, setPlot] = useState(profile?.plotName ?? "প্রধান জমি");
  const [symptom, setSymptom] = useState("");
  const [severity, setSeverity] = useState<"low" | "moderate" | "high">("moderate");
  const [reportedTreatment, setReportedTreatment] = useState("");
  const [followUpDate, setFollowUpDate] = useState(addDaysIso(getTodayIso(), 4));

  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);

  const handleLogSymptom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptom.trim()) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/crop-doctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          crop: crop.trim() || profile?.crop || "ধান",
          plot: plot.trim() || profile?.plotName || "প্রধান জমি",
          symptom: symptom.trim(),
          severity,
          reportedTreatment: reportedTreatment.trim(),
          followUpDate,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        adviceNote?: string;
        adviceError?: string;
        briefingUnavailable?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setMessage({ type: "err", text: data.error ?? "সংরক্ষণ করা যায়নি।" });
        return;
      }
      setSymptom("");
      setReportedTreatment("");
      await refreshMemory();
      if (data.adviceError) {
        setMessage({
          type: "warn",
          text: `লক্ষণ Geniffy স্মৃতিতে সফলভাবে সংরক্ষিত হয়েছে, কিন্তু এই মুহূর্তে মাটির এআই পরামর্শ তৈরি করা যায়নি। (${data.adviceError})`,
        });
      } else {
        const briefingNote = data.briefingUnavailable
          ? " (দ্রষ্টব্য: এই মুহূর্তে পূর্ববর্তী Geniffy ব্রিফিং পড়া যায়নি।)"
          : "";
        setMessage({
          type: "ok",
          text: data.adviceNote
            ? `লক্ষণ সংরক্ষিত হয়েছে! মাটির পরামর্শ: ${data.adviceNote}${briefingNote}`
            : `লক্ষণ Geniffy স্মৃতিতে সংরক্ষিত হয়েছে ও ফলো-আপ তারিখ সেট করা হয়েছে।${briefingNote}`,
        });
      }
    } catch {
      setMessage({ type: "err", text: "নেটওয়ার্ক ত্রুটি — আবার চেষ্টা করুন।" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOutcome = async (
    record: CropSymptomRecord,
    outcome: "improved" | "same" | "worsened",
  ) => {
    setUpdatingId(record.id);
    setMessage(null);
    try {
      const res = await fetch("/api/crop-doctor", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symptomId: record.id,
          crop: record.crop,
          plot: record.plot,
          originalSymptom: record.symptom,
          originalDate: record.date,
          reportedTreatment: record.reportedTreatment,
          outcome,
          outcomeNotes: (outcomeNotes[record.id] ?? "").trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        adviceBn?: string;
        adviceError?: string;
        briefingUnavailable?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setMessage({ type: "err", text: data.error ?? "ফলাফল সংরক্ষণ করা যায়নি।" });
        return;
      }
      await refreshMemory();
      if (data.adviceError) {
        setMessage({
          type: "warn",
          text: `ফলাফল Geniffy স্মৃতিতে সফলভাবে সংরক্ষিত হয়েছে, কিন্তু এই মুহূর্তে মাটির এআই পরামর্শ তৈরি করা যায়নি। (${data.adviceError})`,
        });
      } else {
        const briefingNote = data.briefingUnavailable
          ? " (দ্রষ্টব্য: এই মুহূর্তে পূর্ববর্তী Geniffy ব্রিফিং পড়া যায়নি।)"
          : "";
        setMessage({
          type: "ok",
          text: data.adviceBn
            ? `ফলাফল Geniffy-তে সংরক্ষিত হয়েছে। পরবর্তী ধাপ: ${data.adviceBn}${briefingNote}`
            : `ফলাফল Geniffy স্মৃতিতে সংরক্ষিত হয়েছে।${briefingNote}`,
        });
      }
    } catch {
      setMessage({ type: "err", text: "নেটওয়ার্ক ত্রুটি — আবার চেষ্টা করুন।" });
    } finally {
      setUpdatingId(null);
    }
  };

  const openCases = symptoms.filter((s) => s.status === "open");
  const pastCases = symptoms.filter((s) => s.status !== "open");

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className="rounded-2xl border border-sage-border bg-cream-card p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <MatiMascot mood="care" size={72} />
        <div className="flex-1">
          <h1 className="text-xl sm:text-2xl font-bold text-forest flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-leaf" />
            ফসল স্মৃতি চিকিৎসক (Crop Memory Doctor)
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-relaxed">
            ফসলের লক্ষণ, তারিখ এবং <strong>শুধুমাত্র আপনি নিজে যে চিকিৎসা বা স্প্রে করেছেন</strong> তা এখানে রাখুন। পরেরবার ফিরে এলে মাটি আগের সমস্যা মনে করে জিজ্ঞেস করবে — ফসল ভালো হয়েছে না খারাপ হয়েছে!
          </p>
          <p className="text-[11px] font-medium text-harvest-dark mt-1.5 inline-flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5" />
            নিরাপত্তা নীতি: মাটি নিজে থেকে কোনো রাসায়নিক ওষুধ বা নিশ্চিত রোগ নির্ণয় বানিয়ে বলে না। প্রয়োজনে KVK / ব্লক কৃষি আধিকারিককে দেখান।
          </p>
        </div>
        <Link
          href="/mati-vision"
          className="self-start sm:self-center shrink-0 inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-leaf text-white px-4 py-2.5 text-xs font-bold transition"
        >
          <Camera className="h-4 w-4 text-harvest" />
          মাটি ভিশনে ছবি পরীক্ষা করুন
        </Link>
      </div>

      {!configStatus?.geniffyConfigured && (
        <div className="rounded-xl border border-harvest/60 bg-harvest-soft px-4 py-3 text-xs text-ink">
          Geniffy API key কনফিগার করা নেই। লক্ষণ স্থায়ীভাবে সংরক্ষণ করতে <code>.env.local</code>-এ <code>GENIFFY_API_KEY</code> যোগ করুন।
        </div>
      )}

      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2 ${
            message.type === "ok"
              ? "bg-sage border border-leaf/40 text-forest"
              : message.type === "warn"
                ? "bg-harvest-soft border border-harvest/70 text-ink"
                : "bg-red-50 border border-gamcha/40 text-gamcha"
          }`}
        >
          {message.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-leaf" />}
          {message.type === "warn" && <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-harvest-dark" />}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* New Symptom Form */}
        <form
          onSubmit={handleLogSymptom}
          className="lg:col-span-2 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3.5 h-fit"
        >
          <h2 className="text-base font-bold text-forest flex items-center gap-2">
            <PlusCircle className="h-4.5 w-4.5 text-leaf" />
            নতুন ফসলের লক্ষণ নথিভুক্ত করুন
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-forest">তারিখ</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-forest">তীব্রতা</span>
              <select
                value={severity}
                onChange={(e) =>
                  setSeverity(e.target.value as "low" | "moderate" | "high")
                }
                className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
              >
                <option value="low">হালকা (Low)</option>
                <option value="moderate">মাঝারি (Moderate)</option>
                <option value="high">বেশি (High)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-forest">ফসল</span>
              <input
                required
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-forest">জমির নাম</span>
              <input
                required
                value={plot}
                onChange={(e) => setPlot(e.target.value)}
                className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-forest">
              কী লক্ষণ দেখেছেন? *
            </span>
            <textarea
              required
              rows={3}
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              placeholder="যেমন: পাতার ডগা হলদে হচ্ছে, কিছু পাতায় বাদামি ফোঁটা দাগ দেখা গেছে..."
              className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-forest">
              আপনি কি কোনো চিকিৎসা/স্প্রে করেছেন? (শুধু করে থাকলে লিখুন)
            </span>
            <input
              value={reportedTreatment}
              onChange={(e) => setReportedTreatment(e.target.value)}
              placeholder="খালি রাখুন যদি কিছু না করে থাকেন"
              className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-forest flex items-center gap-1">
              <CalendarClock className="h-3.5 w-3.5" />
              পরবর্তী ফলো-আপ তারিখ
            </span>
            <input
              type="date"
              required
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-forest hover:bg-leaf text-white py-2.5 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "সংরক্ষণ হচ্ছে..." : "লক্ষণ Geniffy-তে সংরক্ষণ করুন"}
          </button>
        </form>

        {/* Follow-up & Recovery Timeline */}
        <div className="lg:col-span-3 space-y-4">
          <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3.5">
            <h2 className="text-base font-bold text-forest">
              চলমান ফলো-আপ কেস ({openCases.length})
            </h2>

            {openCases.length === 0 ? (
              <p className="text-xs text-ink-muted py-4">
                এই মুহূর্তে কোনো খোলা ফসলের লক্ষণ নেই। বাম দিকের ফর্ম দিয়ে নতুন লক্ষণ নথিভুক্ত করুন।
              </p>
            ) : (
              openCases.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-sage-border bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-forest">
                        {rec.crop} • {rec.plot}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        তারিখ: {rec.date} • ফলো-আপ: {rec.followUpDate}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {rec.source === "synthetic_demo" && (
                        <span className="rounded-full bg-harvest-soft text-harvest-dark px-2 py-0.5 text-[10px] font-semibold">
                          নমুনা
                        </span>
                      )}
                      <span className="rounded-full bg-sage text-forest px-2 py-0.5 text-[10px] font-semibold">
                        পর্যবেক্ষণে আছে
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-ink">{rec.symptom}</p>

                  <p className="text-xs text-ink-muted">
                    <strong>নথিভুক্ত চিকিৎসা/স্প্রে:</strong>{" "}
                    {rec.reportedTreatment || "এখনও কোনো স্প্রে বা চিকিৎসা করা হয়নি"}
                  </p>

                  {rec.adviceSummary && (
                    <div className="rounded-lg bg-sage/50 border border-sage-border p-2.5 text-xs text-ink">
                      <strong className="text-forest">মাটির পরামর্শ:</strong>{" "}
                      {rec.adviceSummary}
                    </div>
                  )}

                  {/* Return-visit check-in */}
                  <div className="border-t border-cream-border pt-3 space-y-2">
                    <p className="text-xs font-bold text-forest">
                      মাটির প্রশ্ন: আগের তুলনায় ফসল এখন কেমন আছে?
                    </p>
                    <input
                      value={outcomeNotes[rec.id] ?? ""}
                      onChange={(e) =>
                        setOutcomeNotes((prev) => ({
                          ...prev,
                          [rec.id]: e.target.value,
                        }))
                      }
                      placeholder="ঐচ্ছিক মন্তব্য লিখুন (যেমন: নতুন পাতায় আর দাগ হয়নি)"
                      className="w-full rounded-lg border border-cream-border bg-cream/60 px-3 py-1.5 text-xs focus:outline-none focus:border-leaf"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={updatingId === rec.id}
                        onClick={() => void handleOutcome(rec, "improved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-leaf hover:bg-forest text-white px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        ভালো হয়েছে
                      </button>
                      <button
                        disabled={updatingId === rec.id}
                        onClick={() => void handleOutcome(rec, "same")}
                        className="inline-flex items-center gap-1 rounded-lg bg-harvest-soft border border-harvest/60 text-harvest-dark px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Minus className="h-3.5 w-3.5" />
                        একই আছে
                      </button>
                      <button
                        disabled={updatingId === rec.id}
                        onClick={() => void handleOutcome(rec, "worsened")}
                        className="inline-flex items-center gap-1 rounded-lg bg-gamcha text-white px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        খারাপ হয়েছে
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* Past / Updated Timeline */}
          {pastCases.length > 0 && (
            <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3">
              <h2 className="text-base font-bold text-forest">
                ফলাফলসহ আগের রেকর্ড ({pastCases.length})
              </h2>
              <div className="border-l-2 border-sage-border pl-4 space-y-3">
                {pastCases.map((rec) => (
                  <div key={rec.id} className="relative rounded-xl bg-white border border-cream-border p-3.5 text-xs space-y-1">
                    <span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full bg-leaf border-2 border-white" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-forest">
                        {rec.crop} — {rec.date}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          rec.status === "improved"
                            ? "bg-sage text-forest"
                            : rec.status === "worsened"
                              ? "bg-red-50 text-gamcha"
                              : "bg-harvest-soft text-harvest-dark"
                        }`}
                      >
                        {rec.status === "improved"
                          ? "ভালো হয়েছে"
                          : rec.status === "worsened"
                            ? "খারাপ হয়েছে"
                            : "একই আছে"}
                      </span>
                    </div>
                    <p className="text-ink">{rec.symptom}</p>
                    {rec.outcomeNotes && (
                      <p className="text-ink-muted">
                        <strong>ফলাফল ({rec.outcomeDate}):</strong> {rec.outcomeNotes}
                      </p>
                    )}
                    {rec.adviceSummary && (
                      <p className="text-leaf font-medium">
                        পরবর্তী ধাপ: {rec.adviceSummary}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
