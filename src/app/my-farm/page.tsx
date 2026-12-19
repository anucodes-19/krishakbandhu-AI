"use client";

import React, { useEffect, useState } from "react";
import { Save, Sprout, MapPin, ShieldAlert, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { useFarm } from "@/components/FarmProvider";
import { WEST_BENGAL_DISTRICTS } from "@/lib/districts";
import { getDemoPresetById } from "@/lib/demo-farmers";

export default function MyFarmPage() {
  return (
    <AppShell>
      <MyFarmContent />
    </AppShell>
  );
}

function MyFarmContent() {
  const {
    session,
    memory,
    memoryError,
    refreshMemory,
    refreshWeather,
    configStatus,
  } = useFarm();
  const preset = session ? getDemoPresetById(session.farmerId) : undefined;
  const existing = memoryError ? null : (memory?.profile ?? preset?.profile ?? null);

  const [name, setName] = useState("");
  const [village, setVillage] = useState("");
  const [districtId, setDistrictId] = useState("south-24-parganas");
  const [plotName, setPlotName] = useState("");
  const [plotSizeBigha, setPlotSizeBigha] = useState("2");
  const [soilType, setSoilType] = useState("এঁটেল দোআঁশ (Clay-loam)");
  const [crop, setCrop] = useState("আমন ধান");
  const [variety, setVariety] = useState("");
  const [sowingDate, setSowingDate] = useState("2026-07-15");
  const [irrigationSource, setIrrigationSource] = useState("পুকুর ও বৃষ্টির জল");
  const [previousDamageSummary, setPreviousDamageSummary] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setVillage(existing.village);
      setDistrictId(existing.districtId);
      setPlotName(existing.plotName);
      setPlotSizeBigha(String(existing.plotSizeBigha));
      setSoilType(existing.soilType);
      setCrop(existing.crop);
      setVariety(existing.variety);
      setSowingDate(existing.sowingDate);
      setIrrigationSource(existing.irrigationSource);
      setPreviousDamageSummary(existing.previousDamageSummary);
    } else if (session) {
      setName(session.farmerName);
      setDistrictId(session.districtId);
    }
  }, [existing, session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          village: village.trim(),
          districtId,
          plotName: plotName.trim(),
          plotSizeBigha: Number(plotSizeBigha) || 1,
          soilType,
          crop: crop.trim(),
          variety: variety.trim(),
          sowingDate,
          irrigationSource,
          previousDamageSummary: previousDamageSummary.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "সংরক্ষণ করা যায়নি।" });
        return;
      }
      await Promise.all([refreshMemory(), refreshWeather(districtId)]);
      setFeedback({
        type: "ok",
        text: "আপনার খামারের তথ্য Geniffy স্মৃতিতে নিরাপদে সংরক্ষিত হয়েছে!",
      });
    } catch {
      setFeedback({ type: "err", text: "নেটওয়ার্ক ত্রুটি — আবার চেষ্টা করুন।" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-sage-border bg-cream-card p-5">
        <div className="flex items-center gap-4">
          <MatiMascot mood="happy" size={68} />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-forest flex items-center gap-2">
              <Sprout className="h-5 w-5 text-leaf" />
              আমার খামার (My Farm)
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
              একটি জমির তথ্য, ফসলের জাত, রোপণের তারিখ ও আগের ক্ষতির ইতিহাস এখানে রাখুন। মাটি সবসময় এগুলো মনে রেখে পরামর্শ দেবে।
            </p>
          </div>
        </div>
        {session?.isSyntheticDemo && (
          <span className="self-start rounded-full bg-harvest-soft text-harvest-dark px-3 py-1 text-[11px] font-semibold">
            নমুনা প্রোফাইল
          </span>
        )}
      </div>

      {!configStatus?.geniffyConfigured && (
        <div className="rounded-xl border border-harvest/60 bg-harvest-soft px-4 py-3 text-xs text-ink">
          Geniffy API key কনফিগার না থাকায় প্রোফাইল পরিবর্তন স্থায়ীভাবে সেভ হবে না। <code>.env.local</code>-এ <code>GENIFFY_API_KEY</code> যোগ করুন।
        </div>
      )}

      {memoryError && (
        <div className="rounded-xl border border-gamcha/40 bg-red-50 px-4 py-3 text-xs text-gamcha font-medium">
          Geniffy থেকে খামারের প্রোফাইল লোড করা যায়নি: {memoryError} — অনুগ্রহ করে রিফ্রেশ করে আবার চেষ্টা করুন।
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-sage border border-leaf/40 text-forest"
              : "bg-red-50 border border-gamcha/40 text-gamcha"
          }`}
        >
          {feedback.type === "ok" && <CheckCircle2 className="h-4 w-4 text-leaf" />}
          {feedback.text}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-cream-border bg-cream-card p-5 sm:p-6 shadow-xs space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">কৃষকের নাম *</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              জেলা (পশ্চিমবঙ্গ) *
            </span>
            <select
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            >
              {WEST_BENGAL_DISTRICTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameBn} — {d.blockExampleBn} ({d.nameEn})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">গ্রাম / এলাকা</span>
            <input
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="যেমন: সুর্যনগর, কাকদ্বীপ"
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">জমির নাম (একক জমি MVP) *</span>
            <input
              required
              value={plotName}
              onChange={(e) => setPlotName(e.target.value)}
              placeholder="যেমন: পূর্ব পাড়ার নিচু জমি"
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">জমির পরিমাণ (বিঘা)</span>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={plotSizeBigha}
              onChange={(e) => setPlotSizeBigha(e.target.value)}
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">মাটির ধরন</span>
            <select
              value={soilType}
              onChange={(e) => setSoilType(e.target.value)}
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            >
              <option>এঁটেল দোআঁশ (Clay-loam)</option>
              <option>বেলে দোআঁশ (Sandy-loam)</option>
              <option>পলিমাটি (Alluvial)</option>
              <option>এঁটেল মাটি (Clay)</option>
              <option>লাল কাঁকুরে মাটি (Red laterite)</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">বর্তমান ফসল *</span>
            <input
              required
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              placeholder="যেমন: আমন ধান / আলু / সবজি"
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">জাত (Variety)</span>
            <input
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              placeholder="যেমন: স্বর্ণ সাব-১ / মিনিকেট"
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">রোপণের তারিখ</span>
            <input
              type="date"
              value={sowingDate}
              onChange={(e) => setSowingDate(e.target.value)}
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-forest">সেচের উৎস</span>
            <input
              value={irrigationSource}
              onChange={(e) => setIrrigationSource(e.target.value)}
              placeholder="যেমন: পুকুর, খাল, শ্যালো টিউবওয়েল"
              className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-forest">
            আগের প্রাকৃতিক দুর্যোগ বা ফসল ক্ষতির সংক্ষিপ্ত বিবরণ
          </span>
          <textarea
            rows={3}
            value={previousDamageSummary}
            onChange={(e) => setPreviousDamageSummary(e.target.value)}
            placeholder="যেমন: ২০২৪ সালের ঝড়ে নিচু অংশে জল জমে ধান হেলে পড়েছিল..."
            className="w-full rounded-xl border border-cream-border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-leaf"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-forest hover:bg-leaf text-white px-5 py-2.5 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Geniffy-তে সেভ হচ্ছে..." : "খামারের তথ্য সংরক্ষণ করুন"}
          </button>
        </div>
      </form>

      {/* Previous damage history list pulled from Geniffy */}
      <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
        <h2 className="text-base font-bold text-forest flex items-center gap-2 mb-3">
          <ShieldAlert className="h-4.5 w-4.5 text-gamcha" />
          Geniffy থেকে প্রাপ্ত আগের ক্ষতির রেকর্ড ({memory?.cycloneRecords.length ?? 0})
        </h2>
        {(memory?.cycloneRecords ?? []).length > 0 ? (
          <div className="space-y-2.5">
            {memory!.cycloneRecords.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-cream-border bg-white p-3.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-forest">
                    {rec.eventName} ({rec.date})
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      rec.source === "synthetic_demo"
                        ? "bg-harvest-soft text-harvest-dark"
                        : "bg-sage text-forest"
                    }`}
                  >
                    {rec.source === "synthetic_demo" ? "নমুনা ঐতিহাসিক" : "কৃষকের তথ্য"}
                  </span>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  {rec.crop} • {rec.plot}
                </p>
                <p className="text-xs text-ink mt-1.5">{rec.damageSummary}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">
            কোনো আগের চক্রবাত বা বড় ক্ষতির রেকর্ড সংরক্ষিত নেই।
          </p>
        )}
      </section>
    </div>
  );
}
