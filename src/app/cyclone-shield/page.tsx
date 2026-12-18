"use client";

import React, { useState } from "react";
import {
  ShieldAlert,
  CloudRain,
  Wind,
  CheckSquare,
  Square,
  PlusCircle,
  Sparkles,
  Info,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { CycloneComparisonChart } from "@/components/Charts";
import { useFarm } from "@/components/FarmProvider";
import { getTodayIso } from "@/lib/dates";
import type { CycloneChecklistItem } from "@/lib/types";

export default function CycloneShieldPage() {
  return (
    <AppShell>
      <CycloneShieldContent />
    </AppShell>
  );
}

function CycloneShieldContent() {
  const { memory, weather, refreshMemory, configStatus } = useFarm();
  const profile = memory?.profile;
  const records = memory?.cycloneRecords ?? [];

  const [eventName, setEventName] = useState("");
  const [date, setDate] = useState(getTodayIso());
  const [crop, setCrop] = useState(profile?.crop ?? "আমন ধান");
  const [plot, setPlot] = useState(profile?.plotName ?? "প্রধান জমি");
  const [damageSummary, setDamageSummary] = useState("");
  const [damagePercent, setDamagePercent] = useState("25");
  const [reportedWindKmh, setReportedWindKmh] = useState("");
  const [reportedRainMm, setReportedRainMm] = useState("");
  const [recoveryNotes, setRecoveryNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [checklist, setChecklist] = useState<CycloneChecklistItem[]>([]);
  const [checklistSummary, setChecklistSummary] = useState<string>("");
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const livePeakGust3d = weather
    ? Math.max(
        weather.current.windGustKmh,
        ...weather.daily.slice(0, 3).map((d) => d.windGustMaxKmh),
      )
    : 0;
  const liveRain3d = weather
    ? weather.daily.slice(0, 3).reduce((s, d) => s + d.precipitationMm, 0)
    : 0;

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !damageSummary.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/cyclone-shield", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record",
          eventName: eventName.trim(),
          date,
          crop: crop.trim() || profile?.crop || "ধান",
          plot: plot.trim() || profile?.plotName || "প্রধান জমি",
          damageSummary: damageSummary.trim(),
          damagePercent: damagePercent ? Number(damagePercent) : undefined,
          reportedWindKmh: reportedWindKmh ? Number(reportedWindKmh) : undefined,
          reportedRainMm: reportedRainMm ? Number(reportedRainMm) : undefined,
          recoveryNotes: recoveryNotes.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error ?? "সংরক্ষণ করা যায়নি।" });
        return;
      }
      setEventName("");
      setDamageSummary("");
      setRecoveryNotes("");
      await refreshMemory();
      setStatusMsg({
        type: "ok",
        text: "ঘূর্ণিঝড়/ঝড়ের ক্ষতির রেকর্ড Geniffy স্মৃতিতে সংরক্ষিত হয়েছে!",
      });
    } catch {
      setStatusMsg({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateChecklist = async () => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/cyclone-shield", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checklist" }),
      });
      const data = (await res.json()) as {
        summaryBn?: string;
        items?: CycloneChecklistItem[];
        error?: string;
      };
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error ?? "চেকলিস্ট তৈরি করা যায়নি।" });
        return;
      }
      setChecklistSummary(data.summaryBn ?? "");
      setChecklist(data.items ?? []);
      setCheckedIds({});
    } catch {
      setStatusMsg({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div
        className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center gap-4 ${
          weather?.hasLiveCycloneWarning
            ? "border-gamcha/50 bg-orange-50"
            : "border-sage-border bg-cream-card"
        }`}
      >
        <MatiMascot
          mood={weather?.hasLiveCycloneWarning ? "alert" : "remember"}
          size={76}
        />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-forest flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-gamcha" />
              চক্রবাত সুরক্ষা কবচ (Cyclone Memory Shield)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            আপনার আগের ঘূর্ণিঝড় ক্ষতির স্মৃতি (Geniffy) এবং আজকের <strong>লাইভ যাচাইকৃত Open-Meteo আবহাওয়া</strong> পাশাপাশি তুলনা করে মাটি ব্যক্তিগত প্রস্তুতি তালিকা বানায়।
          </p>
          <p className="text-[11px] text-forest font-medium mt-1.5 inline-flex items-center gap-1">
            <Info className="h-3.5 w-3.5 text-leaf" />
            স্বচ্ছতা নোট: পুরনো ডেমো ঝড়গুলো স্পষ্টভাবে &ldquo;নমুনা ঐতিহাসিক&rdquo; হিসেবে চিহ্নিত — কখনোই ভুয়া লাইভ চক্রবাত সতর্কতা তৈরি করা হয় না।
          </p>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2 ${
            statusMsg.type === "ok"
              ? "bg-sage border border-leaf/40 text-forest"
              : "bg-red-50 border border-gamcha/40 text-gamcha"
          }`}
        >
          {statusMsg.type === "ok" && <CheckCircle2 className="h-4 w-4 text-leaf" />}
          {statusMsg.text}
        </div>
      )}

      {/* Side-by-side Live Verified vs Historical Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Verified Live Weather Alert Card */}
        <section
          className={`rounded-2xl border p-5 shadow-xs ${
            weather?.hasLiveCycloneWarning
              ? "border-gamcha/60 bg-orange-50"
              : "border-leaf/40 bg-sage/45"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-forest">
              লাইভ যাচাইকৃত আবহাওয়া সতর্কতা
            </h2>
            <span className="rounded-full bg-leaf text-white px-2.5 py-0.5 text-[10px] font-semibold">
              Open-Meteo Live
            </span>
          </div>

          {weather ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-ink">
                {weather.cycloneStatusBn}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-white border border-cream-border p-3">
                  <div className="text-ink-muted flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-forest" />
                    ৩ দিনের সর্বোচ্চ ঝাপটা
                  </div>
                  <p className="text-xl font-bold text-forest mt-1">
                    {livePeakGust3d} কিমি/ঘ
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-cream-border p-3">
                  <div className="text-ink-muted flex items-center gap-1">
                    <CloudRain className="h-3.5 w-3.5 text-leaf" />
                    ৩ দিনের মোট বৃষ্টি
                  </div>
                  <p className="text-xl font-bold text-forest mt-1">
                    {liveRain3d.toFixed(1)} মিমি
                  </p>
                </div>
              </div>

              {weather.riskFlags.length > 0 && (
                <div className="space-y-2">
                  {weather.riskFlags.map((flag) => (
                    <div
                      key={flag.id}
                      className="rounded-xl bg-white border border-cream-border px-3 py-2 text-xs"
                    >
                      <div className="flex justify-between font-bold text-forest">
                        <span>{flag.titleBn}</span>
                        <span className="text-leaf">{flag.metricLabel}</span>
                      </div>
                      <p className="text-ink-muted mt-0.5">{flag.detailBn}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Open-Meteo লাইভ ডেটা পাওয়া যায়নি — অনুগ্রহ করে পরে রিফ্রেশ করুন।
            </p>
          )}
        </section>

        {/* Historical Comparison Chart */}
        <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-forest">
              ঐতিহাসিক ক্ষতি বনাম লাইভ পূর্বাভাস
            </h2>
            <span className="rounded-full bg-harvest-soft text-harvest-dark px-2.5 py-0.5 text-[10px] font-semibold">
              তুলনা চিত্র
            </span>
          </div>
          <CycloneComparisonChart
            history={records}
            livePeakGustKmh={livePeakGust3d}
            liveRain3dMm={liveRain3d}
          />
          {records.length === 0 && (
            <p className="text-xs text-ink-muted mt-3">
              এই কৃষকের কোনো আগের ঘূর্ণিঝড় ক্ষতির রেকর্ড নেই — তাই কেবল লাইভ ৩ দিনের পূর্বাভাস দেখানো হচ্ছে।
            </p>
          )}
        </section>
      </div>

      {/* Personalized Preparation Checklist (Gemini + Geniffy Briefing + Open-Meteo) */}
      <section className="rounded-2xl border border-harvest/60 bg-cream-card p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-harvest-dark" />
              ব্যক্তিগত প্রস্তুতি চেকলিস্ট (বাংলায় — কখন কী করবেন)
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Geniffy স্মৃতি + লাইভ Open-Meteo তথ্য দেখে Gemini API দিয়ে তাৎক্ষণিক চেকলিস্ট তৈরি হয়।
            </p>
          </div>
          <button
            onClick={() => void handleGenerateChecklist()}
            disabled={generating}
            className="shrink-0 rounded-xl bg-forest hover:bg-leaf text-white px-4 py-2.5 text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {generating ? "মাটি তালিকা বানাচ্ছে..." : "প্রস্তুতি চেকলিস্ট তৈরি করুন"}
          </button>
        </div>

        {!configStatus?.geminiConfigured && (
          <p className="text-xs text-harvest-dark bg-harvest-soft rounded-xl px-3 py-2">
            Gemini API key অনুপস্থিত থাকায় এআই-চালিত চেকলিস্ট তৈরি হবে না। <code>.env.local</code>-এ <code>GEMINI_API_KEY</code> যোগ করুন।
          </p>
        )}

        {checklistSummary && (
          <div className="rounded-xl bg-sage/60 border border-sage-border p-3.5 text-sm text-ink flex items-start gap-3">
            <MatiMascot mood="remember" size={40} />
            <p className="leading-relaxed">{checklistSummary}</p>
          </div>
        )}

        {checklist.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {checklist.map((item) => {
              const done = Boolean(checkedIds[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setCheckedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className={`text-left rounded-xl border p-3.5 flex items-start gap-3 transition cursor-pointer ${
                    done
                      ? "border-leaf/40 bg-sage/50 opacity-80"
                      : "border-cream-border bg-white hover:border-leaf"
                  }`}
                >
                  {done ? (
                    <CheckSquare className="h-5 w-5 text-leaf shrink-0 mt-0.5" />
                  ) : (
                    <Square className="h-5 w-5 text-ink-muted shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-harvest-dark bg-harvest-soft px-2 py-0.5 rounded-full">
                        কখন: {item.whenBn}
                      </span>
                      <span className="text-[10px] text-ink-muted">
                        উৎস: {item.basedOnBn}
                      </span>
                    </div>
                    <p
                      className={`text-sm font-medium text-ink ${
                        done ? "line-through text-ink-muted" : ""
                      }`}
                    >
                      {item.taskBn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Records + Add New Record */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-forest">
            সংরক্ষিত আগের ঘূর্ণিঝড়/ঝড়ের ক্ষতি ({records.length})
          </h2>
          {records.length === 0 ? (
            <p className="text-xs text-ink-muted py-4">
              কোনো আগের ঘূর্ণিঝড় ক্ষতির রেকর্ড এখনও সংরক্ষিত নেই।
            </p>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-cream-border bg-white p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-forest">
                    {rec.eventName} — {rec.date}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      rec.source === "synthetic_demo"
                        ? "bg-harvest-soft text-harvest-dark"
                        : "bg-sage text-forest"
                    }`}
                  >
                    {rec.source === "synthetic_demo"
                      ? "নমুনা ঐতিহাসিক (Synthetic Demo)"
                      : "কৃষকের নিজস্ব রেকর্ড"}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  ফসল: {rec.crop} • জমি: {rec.plot}
                  {rec.damagePercent !== undefined ? ` • আনুমানিক ক্ষতি: ${rec.damagePercent}%` : ""}
                </p>
                <p className="text-sm text-ink">{rec.damageSummary}</p>
                {rec.recoveryNotes && (
                  <p className="text-xs text-leaf font-medium">
                    পুনরুদ্ধার পদক্ষেপ: {rec.recoveryNotes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSaveRecord}
          className="lg:col-span-2 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3 h-fit"
        >
          <h2 className="text-base font-bold text-forest flex items-center gap-2">
            <PlusCircle className="h-4.5 w-4.5 text-leaf" />
            নতুন ঝড়/ক্ষতির রেকর্ড যোগ করুন
          </h2>
          <input
            required
            value={eventName}
            onChange={(e) => setEventName(e.target.value)}
            placeholder="ঘূর্ণিঝড় বা দুর্যোগের নাম"
            className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
            <input
              type="number"
              min="0"
              max="100"
              value={damagePercent}
              onChange={(e) => setDamagePercent(e.target.value)}
              placeholder="ক্ষতি (%)"
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              required
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              placeholder="ক্ষতিগ্রস্ত ফসল"
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
            <input
              required
              value={plot}
              onChange={(e) => setPlot(e.target.value)}
              placeholder="জমির নাম"
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              min="0"
              value={reportedWindKmh}
              onChange={(e) => setReportedWindKmh(e.target.value)}
              placeholder="হাওয়া কিমি/ঘ (ঐচ্ছিক)"
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
            <input
              type="number"
              min="0"
              value={reportedRainMm}
              onChange={(e) => setReportedRainMm(e.target.value)}
              placeholder="বৃষ্টি মিমি (ঐচ্ছিক)"
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
          </div>
          <textarea
            required
            rows={3}
            value={damageSummary}
            onChange={(e) => setDamageSummary(e.target.value)}
            placeholder="কী ধরনের ক্ষতি হয়েছিল তা লিখুন..."
            className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
          />
          <input
            value={recoveryNotes}
            onChange={(e) => setRecoveryNotes(e.target.value)}
            placeholder="কীভাবে সামলেছিলেন (ঐচ্ছিক)"
            className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-forest hover:bg-leaf text-white py-2.5 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {saving ? "সংরক্ষণ হচ্ছে..." : "Geniffy স্মৃতিতে যোগ করুন"}
          </button>
        </form>
      </div>
    </div>
  );
}
