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
import { useLanguage } from "@/components/LanguageProvider";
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
  const { lang, copy } = useLanguage();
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
          {copy.loadingDashboard}
        </p>
      </div>
    );
  }

  const demoPreset = session ? getDemoPresetById(session.farmerId) : undefined;
  const profile = memory?.profile ?? demoPreset?.profile ?? null;
  const district = getDistrictById(
    profile?.districtId ?? session?.districtId ?? "south-24-parganas",
  );
  const districtLabel = lang === "en" ? district.nameEn : district.nameBn;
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
      ? lang === "en"
        ? "Check field bunds and drainage paths based on the strong wind warning."
        : "আবহাওয়ার তীব্র হাওয়ার সতর্কতা মিলিয়ে জমির আল ও জল নিকাশের পথ পরীক্ষা করুন।"
      : openSymptoms.length > 0
        ? lang === "en"
          ? `Check your earlier crop issue (${openSymptoms[0].crop}) today and report whether it improved or worsened.`
          : `আগের ফসল সমস্যা (${openSymptoms[0].crop}) আজ পর্যবেক্ষণ করে ভালো হয়েছে না খারাপ হয়েছে জানান।`
        : weather && weather.current.humidityPercent >= 85
          ? lang === "en"
            ? "Humidity is high — after morning dew dries, check under leaves for spots."
            : "বাতাসে আর্দ্রতা বেশি — সকালের শিশির শুকানোর পর পাতার নিচে দাগ আছে কি না দেখুন।"
          : lang === "en"
            ? "Check soil moisture before irrigating lightly today, and log it in Crop Diary."
            : "জমির মাটির আর্দ্রতা দেখে আজ শুধু প্রয়োজন হলেই হালকা সেচ দিন এবং ফসলের ডায়েরিতে লিখুন।");

  const todayActionDue =
    pendingAction?.dueDate ??
    openSymptoms[0]?.followUpDate ??
    new Date().toISOString().slice(0, 10);

  const HOW_TO_ICONS = [Sprout, MessageCircle, Camera, BrainCircuit];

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
                {copy.tagline}
              </span>
              {session?.isSyntheticDemo && (
                <span className="rounded-full bg-harvest text-forest-deep px-2.5 py-0.5 text-[10px] font-bold">
                  {copy.syntheticDemoBadge}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
              {copy.greetingPrefix}, {profile?.name ?? session?.farmerName}!
            </h1>
            <p className="text-sm text-cream/90 mt-2 max-w-2xl leading-relaxed">
              {weather?.hasLiveCycloneWarning
                ? lang === "en"
                  ? `Stay alert — Open-Meteo shows strong wind gusts around ${districtLabel}. I can prepare a checklist using your ${cycloneHistory.length} stored storm record(s).`
                  : `সতর্ক থাকুন — Open-Meteo লাইভ পূর্বাভাসে ${districtLabel} এলাকায় দমকা হাওয়ার ইঙ্গিত মিলেছে। আমি আপনার আগের ${cycloneHistory.length}টি ঝড়ের স্মৃতি দেখে প্রস্তুতি তালিকা তৈরি রাখতে পারি।`
                : lang === "en"
                  ? `Live weather for ${districtLabel}: ${weather ? `${weather.current.temperatureC}°C (${weather.current.conditionBn})` : "loading"}. ${
                      memory?.geniffyConfigured
                        ? `${memory.totalMemories} memories saved in Geniffy.`
                        : "Add your Geniffy key in .env.local to enable persistent memory."
                    }`
                  : `আজ ${districtLabel} এলাকায় ${weather ? weather.current.conditionBn : "আবহাওয়া তথ্য লোড হচ্ছে"}। ${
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
                {copy.askMatiBtn}
              </Link>
              <Link
                href="/cyclone-shield"
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 text-white px-4 py-2 text-sm font-medium transition"
              >
                <ShieldAlert className="h-4 w-4" />
                {copy.cycloneShieldBtn}
              </Link>
              <button
                onClick={refreshAll}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3 py-2 text-xs font-medium text-cream hover:bg-white/10 transition cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {copy.refreshBtn}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* How to use KrishakBandhu AI */}
      <section className="rounded-2xl border border-sage-border bg-cream-card p-5 shadow-xs space-y-3">
        <div>
          <h2 className="text-base font-bold text-forest">{copy.howToTitle}</h2>
          <p className="text-xs text-ink-muted mt-0.5">{copy.howToSubtitle}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {copy.howToSteps.map((item, idx) => {
            const StepIcon = HOW_TO_ICONS[idx] ?? Sprout;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-xl border border-cream-border bg-white hover:border-leaf hover:bg-sage/40 p-3.5 flex flex-col justify-between gap-2.5 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-forest text-harvest text-xs font-bold">
                      {item.step}
                    </span>
                    <StepIcon className="h-4 w-4 text-leaf" />
                  </div>
                  <p className="text-sm font-bold text-forest">{item.title}</p>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-leaf group-hover:underline">
                  {item.cta} <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            );
          })}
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
                  {copy.demoSeedTitle}
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {copy.demoSeedDesc}
                </p>
              </div>
            </div>
            <button
              onClick={seedSyntheticDemo}
              disabled={refreshing}
              className="shrink-0 rounded-xl bg-forest text-white px-4 py-2 text-xs font-semibold hover:bg-leaf transition cursor-pointer"
            >
              {copy.demoSeedBtn}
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
                {copy.currentWeatherTitle} — {districtLabel}
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {copy.weatherSubtitle}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sage text-forest px-2.5 py-1 text-[11px] font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5 text-leaf" />
              {copy.liveDataBadge}
            </span>
          </div>

          {weather ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <ThermometerSun className="h-3.5 w-3.5 text-harvest-dark" />
                    {copy.temperature}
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
                    {copy.humidity}
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.humidityPercent}%
                  </p>
                  <p className="text-[11px] text-ink-muted">{copy.humiditySub}</p>
                </div>
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Wind className="h-3.5 w-3.5 text-forest" />
                    {copy.windGust}
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.windSpeedKmh}
                    <span className="text-xs font-medium text-ink-muted ml-1">{copy.unitKmh}</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {copy.gustPrefix} {weather.current.windGustKmh} {copy.unitKmh}
                  </p>
                </div>
                <div className="rounded-xl bg-cream border border-cream-border p-3">
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <CloudRain className="h-3.5 w-3.5 text-leaf" />
                    {copy.currentRain}
                  </div>
                  <p className="text-2xl font-bold text-forest mt-1">
                    {weather.current.precipitationMm}
                    <span className="text-xs font-medium text-ink-muted ml-1">{copy.unitMm}</span>
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {copy.next3DaysRainPrefix}{" "}
                    {weather.daily
                      .slice(0, 3)
                      .reduce((s, d) => s + d.precipitationMm, 0)
                      .toFixed(1)}{" "}
                    {copy.unitMm}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-cream-border bg-white p-3.5">
                <p className="text-xs font-semibold text-forest mb-2">
                  {copy.forecast7Title}
                </p>
                <ForecastMiniChart daily={weather.daily} />
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-muted py-6">
              {copy.weatherUnavailable}
            </p>
          )}
        </section>

        {/* Right Column: Today's Farming Action + Crop Overview */}
        <div className="space-y-5">
          {/* Today's Action */}
          <section className="rounded-2xl border border-harvest/60 bg-harvest-soft/75 p-5 shadow-xs">
            <div className="flex items-center gap-2 text-harvest-dark text-xs font-bold mb-2">
              <CalendarClock className="h-4 w-4" />
              {copy.todayActionTitle}
            </div>
            <p className="text-sm font-semibold text-ink leading-relaxed">
              {todayActionText}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
              <span>
                {copy.dateLabel}: {todayActionDue}
              </span>
              <Link
                href="/ask-mati"
                className="font-semibold text-forest inline-flex items-center gap-1 hover:underline"
              >
                {copy.detailsLink} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>

          {/* Crop Overview Card */}
          <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <Sprout className="h-4.5 w-4.5 text-leaf" />
                {copy.cropOverviewTitle}
              </h2>
              <Link
                href="/my-farm"
                className="text-xs font-semibold text-leaf hover:underline"
              >
                {copy.editLink}
              </Link>
            </div>

            {profile ? (
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">{copy.plotLabel}</dt>
                  <dd className="font-semibold text-ink text-right">
                    {profile.plotName} ({profile.plotSizeBigha} {copy.bighaUnit})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">{copy.cropVarietyLabel}</dt>
                  <dd className="font-semibold text-forest text-right">
                    {profile.crop} ({profile.variety})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">{copy.soilTypeLabel}</dt>
                  <dd className="font-medium text-ink text-right">{profile.soilType}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">{copy.sowingDateLabel}</dt>
                  <dd className="font-medium text-ink text-right">
                    {profile.sowingDate}
                    {cropAge !== null && (
                      <span className="ml-1.5 text-[11px] px-2 py-0.5 rounded-full bg-sage text-forest">
                        {cropAge} {copy.daysUnit}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-ink-muted">
                {copy.noCropProfile}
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
                {copy.cycloneCardTitle}
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {copy.cycloneCardSub}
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
              : copy.awaitingWeather}
          </p>

          <p className="text-xs text-ink-muted mt-3">
            {copy.historicalRecordsLabel}{" "}
            <strong className="text-forest">
              {cycloneHistory.length}
              {copy.countSuffix}
            </strong>
            {cycloneHistory.some((c) => c.source === "synthetic_demo") && (
              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-harvest-soft text-harvest-dark">
                {copy.includesSyntheticBadge}
              </span>
            )}
          </p>

          <Link
            href="/cyclone-shield"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:text-leaf"
          >
            {copy.cycloneCardLink} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>

        {/* Crop Memory Doctor Follow-Up Panel */}
        <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <Stethoscope className="h-4.5 w-4.5 text-leaf" />
                {copy.doctorCardTitle}
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {copy.doctorCardSub}
              </p>
            </div>
            <MatiMascot mood="care" size={44} />
          </div>

          {openSymptoms.length > 0 ? (
            <div className="rounded-xl bg-sage/50 border border-sage-border p-3 text-xs space-y-1">
              <p className="font-bold text-forest">
                {copy.openCasesLabel} ({openSymptoms.length}
                {copy.countSuffix})
              </p>
              <p className="text-ink line-clamp-2">{openSymptoms[0].symptom}</p>
              <p className="text-[11px] text-leaf font-medium">
                {copy.nextCheckLabel}: {openSymptoms[0].followUpDate}
              </p>
            </div>
          ) : (
            <p className="text-xs text-ink-muted bg-cream rounded-xl border border-cream-border p-3">
              {copy.noOpenCases}
            </p>
          )}

          <Link
            href="/crop-doctor"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:text-leaf"
          >
            {openSymptoms.length > 0
              ? copy.reportOutcomeLink
              : copy.logSymptomLink}{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/mati-vision"
            className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-sage hover:bg-leaf hover:text-white text-forest px-3 py-2 text-xs font-bold transition"
          >
            <Camera className="h-3.5 w-3.5" />
            {copy.matiVisionCta}
          </Link>
        </section>

        {/* Geniffy Memory Centre Snapshot */}
        <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-forest flex items-center gap-2">
                <BrainCircuit className="h-4.5 w-4.5 text-forest" />
                {copy.memoryCardTitle}
              </h2>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {copy.memoryCardSub}
              </p>
            </div>
            <MatiMascot mood="remember" size={44} />
          </div>

          <div className="rounded-xl bg-cream border border-cream-border p-3 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-ink-muted">{copy.geniffyConnectionLabel}</span>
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
                  ? copy.statusConnected
                  : memory?.connectionStatus === "error" || memoryError
                    ? copy.statusError
                    : memory?.connectionStatus === "not_configured"
                      ? copy.statusMissingKey
                      : copy.statusChecking}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">{copy.savedMemoriesLabel}</span>
              <span className="font-bold text-forest">
                {memoryError || memory?.listUnavailable ? "—" : (memory?.totalMemories ?? 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">{copy.diaryEntriesLabel}</span>
              <span className="font-bold text-forest">
                {memory?.diaryEntries.length ?? 0}
              </span>
            </div>
          </div>

          <Link
            href="/memory-centre"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-forest hover:text-leaf"
          >
            {copy.memoryCardLink} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </div>
    </div>
  );
}
