"use client";

import React from "react";
import Link from "next/link";
import {
  CloudRain,
  Wind,
  Droplets,
  ThermometerSun,
  Sprout,
  CalendarClock,
  ShieldAlert,
  Stethoscope,
  MessageCircle,
  ArrowRight,
  RefreshCw,
  BrainCircuit,
  Database,
  CheckCircle2,
  Camera,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { ForecastMiniChart } from "@/components/Charts";
import { useFarm } from "@/components/FarmProvider";
import { getDistrictById } from "@/lib/districts";
import { getDemoPresetById } from "@/lib/demo-farmers";

function daysSince(isoDate: string | undefined): number | null {
  if (!isoDate) return null;
  const start = new Date(`${isoDate}T00:00:00Z`).getTime();
  if (Number.isNaN(start)) return null;
  const now = Date.now();
  const diff = Math.floor((now - start) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : null;
}

export default function DashboardPage() {
  return (
    <AppShell>
      <DashboardContent />
    </AppShell>
  );
}

function DashboardContent() {
  const {
    session,
    memory,
    memoryError,
    weather,
    configStatus,
    loading,
    refreshing,
    refreshAll,
    seedSyntheticDemo,
    errorBanner,
  } = useFarm();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <MatiMascot mood="thinking" size={88} />
        <p className="text-sm font-medium text-forest">
          মাটি আপনার খামারের তথ্য ও লাইভ আবহাওয়া আনছে...
        </p>
      </div>
    );
  }

  const demoPreset = session ? getDemoPresetById(session.farmerId) : undefined;
  const profile = memory?.profile ?? demoPreset?.profile ?? null;
  const district = getDistrictById(
    profile?.districtId ?? session?.districtId ?? "south-24-parganas",
  );
  const cropAge = daysSince(profile?.sowingDate);

  const openSymptoms = (memory?.symptoms ?? []).filter((s) => s.status === "open");
  const cycloneHistory = memory?.cycloneRecords ?? [];
  const pendingAction = memory?.pendingAction;

  const matiMood = weather?.hasLiveCycloneWarning
    ? "alert"
    : openSymptoms.length > 0
      ? "care"
      : "welcome";

  const todayActionText =
    pendingAction?.actionBn ??
    (weather?.hasLiveCycloneWarning
      ? "আবহাওয়ার তীব্র হাওয়ার সতর্কতা মিলিয়ে জমির আল ও জল নিকাশের পথ পরীক্ষা করুন।"
      : openSymptoms.length > 0
        ? `আগের ফসল সমস্যা (${openSymptoms[0].crop}) আজ পর্যবেক্ষণ করে ভালো হয়েছে না খারাপ হয়েছে জানান।`
        : weather && weather.current.humidityPercent >= 85
          ? "বাতাসে আর্দ্রতা বেশি — সকালের শিশির শুকানোর পর পাতার নিচে দাগ আছে কি না দেখুন।"
          : "জমির মাটির আর্দ্রতা দেখে আজ শুধু প্রয়োজন হলেই হালকা সেচ দিন এবং ফসলের ডায়েরিতে লিখুন।");

  const todayActionDue =
    pendingAction?.dueDate ??
    openSymptoms[0]?.followUpDate ??
    new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      {errorBanner && (
        <div className="rounded-xl border border-gamcha/30 bg-red-50 px-4 py-3 text-sm text-gamcha">
          {errorBanner}
        </div>
      )}

      {/* Mati Welcome Hero */}
      <section className="rounded-3xl bg-forest text-cream p-5 sm:p-7 shadow-sm relative overflow-hidden">
        <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-harvest/15 pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 h-40 w-40 rounded-full bg-leaf-soft/30 pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <MatiMascot mood={matiMood} size={96} className="drop-shadow-md" />
          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-medium text-harvest">
                <Sprout className="h-3.5 w-3.5" />
                মাটির বন্ধু, কৃষকের সাথী।
              </span>
              {session?.isSyntheticDemo && (
                <span className="rounded-full bg-harvest text-forest-deep px-2.5 py-0.5 text-[10px] font-bold">
                  নমুনা প্রোফাইল (Synthetic Demo)
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
              নমস্কার, {profile?.name ?? session?.farmerName}!
            </h1>
            <p className="text-sm text-cream/90 mt-2 max-w-2xl leading-relaxed">
              {weather?.hasLiveCycloneWarning
                ? `সতর্ক থাকুন — Open-Meteo লাইভ পূর্বাভাসে ${district.nameBn} এলাকায় দমকা হাওয়ার ইঙ্গিত মিলেছে। আমি আপনার আগের ${cycloneHistory.length}টি ঝড়ের স্মৃতি দেখে প্রস্তুতি তালিকা তৈরি রাখতে পারি।`
                : `আজ ${district.nameBn} এলাকায় ${weather ? weather.current.conditionBn : "আবহাওয়া তথ্য লোড হচ্ছে"}। ${
                    memory?.geniffyConfigured
                      ? `আপনার খামারের ${memory.totalMemories}টি স্মৃতি Geniffy-তে সংরক্ষিত আছে।`
                      : "স্থায়ী স্মৃতি চালু করতে .env.local-এ Geniffy key যোগ করুন।"
                  }`}
            </p>

            <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-2.5">
              <Link
                href="/ask-mati"
                className="inline-flex items-center gap-2 rounded-xl bg-harvest text-forest-deep px-4 py-2 text-sm font-bold hover:brightness-95 transition"
              >
                <MessageCircle className="h-4 w-4" />
                মাটিকে জিজ্ঞেস করুন
              </Link>
              <Link
                href="/cyclone-shield"
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 text-white px-4 py-2 text-sm font-medium transition"
              >
                <ShieldAlert className="h-4 w-4" />
                চক্রবাত কবচ দেখুন
              </Link>
              <button
                onClick={refreshAll}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3 py-2 text-xs font-medium text-cream hover:bg-white/10 transition cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                রিফ্রেশ
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Demo Seed Prompt when space is genuinely empty for a demo preset */}
      {session?.isSyntheticDemo &&
        configStatus?.geniffyConfigured &&
        memory &&
        !memoryError &&
        !memory.listUnavailable &&
        memory.connectionStatus === "connected" &&
        memory.totalMemories === 0 && (
          <div className="rounded-2xl border border-dashed border-leaf bg-sage/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Database className="h-5 w-5 text-forest shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-forest">
                  এই নমুনা কৃষকের Geniffy স্মৃতি এখনও খালি
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  চাইলে এক ক্লিকে কৃত্রিম (Synthetic) ঐতিহাসিক ঘূর্ণিঝড়, ফসলের ডায়েরি ও লক্ষণের রেকর্ড লোড করে পুরো save → return → retrieve প্রবাহ পরীক্ষা করুন।
                </p>
              </div>
            </div>
            <button
              onClick={seedSyntheticDemo}
              disabled={refreshing}
              className="shrink-0 rounded-xl bg-forest text-white px-4 py-2 text-xs font-semibold hover:bg-leaf transition cursor-pointer"
            >
              নমুনা ইতিহাস লোড করুন
            </button>
          </div>
        )}

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Live Weather Hero Card (2 cols on desktop) */}
        <section className="lg:col-span-2 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <CloudRain className="h-5 w-5 text-leaf" />
                বর্তমান আবহাওয়া — {district.nameBn}
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                উৎস: Open-Meteo লাইভ যাচাইকৃত পূর্বাভাস (API key লাগে না)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sage text-forest px-2.5 py-1 text-[11px] font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5 text-leaf" />
              লাইভ ডেটা
            </span>
          </div>

          {weather ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <ThermometerSun className="h-3.5 w-3.5 text-harvest-dark" />
                    তাপমাত্রা
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.temperatureC}°C
                  </p>
                  <p className="text-[11px] text-ink-muted truncate">
                    {weather.current.conditionBn}
                  </p>
                </div>
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Droplets className="h-3.5 w-3.5 text-leaf" />
                    আর্দ্রতা
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.humidityPercent}%
                  </p>
                  <p className="text-[11px] text-ink-muted">বাতাসে জলীয় বাষ্প</p>
                </div>
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Wind className="h-3.5 w-3.5 text-forest" />
                    বাতাস / ঝাপটা
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.windSpeedKmh}
                    <span className="text-xs font-medium text-ink-muted ml-1">কিমি/ঘ</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    দমকা {weather.current.windGustKmh} কিমি/ঘ
                  </p>
                </div>
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <CloudRain className="h-3.5 w-3.5 text-leaf" />
                    বর্তমান বৃষ্টি
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.precipitationMm}
                    <span className="text-xs font-medium text-ink-muted ml-1">মিমি</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    আগামী ৩ দিনে{" "}
                    {weather.daily
                      .slice(0, 3)
                      .reduce((s, d) => s + d.precipitationMm, 0)
                      .toFixed(1)}{" "}
                    মিমি
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-cream-border bg-white p-3.5">
                <p className="text-xs font-semibold text-forest mb-2">
                  আগামী ৭ দিনের তাপমাত্রা, বৃষ্টি ও দমকা হাওয়া
                </p>
                <ForecastMiniChart daily={weather.daily} />
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-muted py-6">
              এই মুহূর্তে Open-Meteo আবহাওয়া আনা যাচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করে রিফ্রেশ করুন।
            </p>
          )}
        </section>

        {/* Right Column: Today's Farming Action + Crop Overview */}
        <div className="space-y-5">
          {/* Today's Action */}
          <section className="rounded-2xl border border-harvest/60 bg-harvest-soft/75 p-5 shadow-xs">
            <div className="flex items-center gap-2 text-harvest-dark text-xs font-bold mb-2">
              <CalendarClock className="h-4 w-4" />
              আজকের প্রধান করণীয়
            </div>
            <p className="text-sm font-semibold text-ink leading-relaxed">
              {todayActionText}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
              <span>তারিখ: {todayActionDue}</span>
              <Link
                href="/ask-mati"
                className="font-semibold text-forest inline-flex items-center gap-1 hover:underline"
              >
                বিস্তারিত <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>

          {/* Crop Overview Card */}
          <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <Sprout className="h-4.5 w-4.5 text-leaf" />
                ফসলের সংক্ষিপ্ত চিত্র
              </h2>
              <Link
                href="/my-farm"
                className="text-xs font-semibold text-leaf hover:underline"
              >
                সম্পাদনা
              </Link>
            </div>

            {profile ? (
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">জমি</dt>
                  <dd className="font-semibold text-ink text-right">
                    {profile.plotName} ({profile.plotSizeBigha} বিঘা)
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">ফসল ও জাত</dt>
                  <dd className="font-semibold text-forest text-right">
                    {profile.crop} ({profile.variety})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">মাটির ধরন</dt>
                  <dd className="font-medium text-ink text-right">{profile.soilType}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">রোপণের তারিখ</dt>
                  <dd className="font-medium text-ink text-right">
                    {profile.sowingDate}
                    {cropAge !== null && (
                      <span className="ml-1.5 text-[11px] px-2 py-0.5 rounded-full bg-sage text-forest">
                        {cropAge} দিন
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-ink-muted">
                এখনও জমির তথ্য যোগ করা হয়নি। &ldquo;আমার খামার&rdquo; থেকে যুক্ত করুন।
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Bottom 3-Column Feature Panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Cyclone Memory Shield Panel */}
        <section
          className={`rounded-2xl border p-5 shadow-xs ${
            weather?.hasLiveCycloneWarning
              ? "border-gamcha/50 bg-orange-50"
              : "border-sage-border bg-cream-card"
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <ShieldAlert className="h-4.5 w-4.5 text-gamcha" />
                চক্রবাত সুরক্ষা কবচ
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Cyclone Memory Shield
              </p>
            </div>
            <MatiMascot
              mood={weather?.hasLiveCycloneWarning ? "alert" : "remember"}
              size={44}
            />
          </div>

          <p className="text-xs font-medium text-ink leading-relaxed bg-white/80 rounded-xl border border-cream-border p-3">
            {weather
              ? weather.cycloneStatusBn
              : "লাইভ আবহাওয়া যাচাইয়ের অপেক্ষায়..."}
          </p>

          <p className="text-xs text-ink-muted mt-3">
            সংরক্ষিত ঐতিহাসিক রেকর্ড:{" "}
            <strong className="text-forest">{cycloneHistory.length}টি</strong>
            {cycloneHistory.some((c) => c.source === "synthetic_demo") && (
              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-harvest-soft text-harvest-dark">
                নমুনা ইতিহাসসহ
              </span>
            )}
          </p>

          <Link
            href="/cyclone-shield"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:text-leaf"
          >
            প্রস্তুতি তালিকা ও তুলনা দেখুন <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>

        {/* Crop Memory Doctor Follow-Up Panel */}
        <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <Stethoscope className="h-4.5 w-4.5 text-leaf" />
                ফসল স্মৃতি চিকিৎসক
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Crop Memory Doctor
              </p>
            </div>
            <MatiMascot mood="care" size={44} />
          </div>

          {openSymptoms.length > 0 ? (
            <div className="rounded-xl bg-sage/50 border border-sage-border p-3 text-xs space-y-1">
              <p className="font-bold text-forest">
                চলমান পর্যবেক্ষণ ({openSymptoms.length}টি)
              </p>
              <p className="text-ink line-clamp-2">{openSymptoms[0].symptom}</p>
              <p className="text-[11px] text-leaf font-medium">
                পরবর্তী খোঁজ: {openSymptoms[0].followUpDate}
              </p>
            </div>
          ) : (
            <p className="text-xs text-ink-muted bg-cream rounded-xl border border-cream-border p-3">
              এখন কোনো খোলা লক্ষণ নেই। পাতায় দাগ বা সমস্যা দেখলে এখানে নথিভুক্ত করুন।
            </p>
          )}

          <Link
            href="/crop-doctor"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:text-leaf"
          >
            {openSymptoms.length > 0
              ? "অবস্থা ভালো হয়েছে না খারাপ জানান"
              : "নতুন লক্ষণ নথিভুক্ত করুন"}{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/mati-vision"
            className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-sage hover:bg-leaf hover:text-white text-forest px-3 py-2 text-xs font-bold transition"
          >
            <Camera className="h-3.5 w-3.5" />
            মাটি ভিশন — ছবি দিয়ে পরীক্ষা করুন
          </Link>
        </section>

        {/* Geniffy Memory Centre Snapshot */}
        <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <BrainCircuit className="h-4.5 w-4.5 text-forest" />
                স্মৃতি কেন্দ্র (Geniffy)
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                মাটি আপনার সম্পর্কে কী মনে রেখেছে
              </p>
            </div>
            <MatiMascot mood="remember" size={44} />
          </div>

          <div className="rounded-xl bg-cream border border-cream-border p-3 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-ink-muted">Geniffy সংযোগ</span>
              <span
                className={`font-semibold ${
                  memory?.connectionStatus === "connected"
                    ? "text-leaf"
                    : memory?.connectionStatus === "error" || memoryError
                      ? "text-gamcha"
                      : memory?.connectionStatus === "not_configured"
                        ? "text-harvest-dark"
                        : "text-ink-muted"
                }`}
              >
                {memory?.connectionStatus === "connected"
                  ? "সক্রিয়"
                  : memory?.connectionStatus === "error" || memoryError
                    ? "সংযোগ ত্রুটি"
                    : memory?.connectionStatus === "not_configured"
                      ? "Key অনুপস্থিত"
                      : "যাচাই হচ্ছে..."}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">সংরক্ষিত স্মৃতি</span>
              <span className="font-bold text-forest">
                {memoryError || memory?.listUnavailable ? "—" : (memory?.totalMemories ?? 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">ডায়েরি এন্ট্রি</span>
              <span className="font-bold text-forest">
                {memory?.diaryEntries.length ?? 0}
              </span>
            </div>
          </div>

          <Link
            href="/memory-centre"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:text-leaf"
          >
            স্মৃতি দেখুন বা মুছুন (Forget Me) <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </div>
    </div>
  );
}
