"use client";

import React from "react";
import type { CycloneDamageRecord, DailyForecast } from "@/lib/types";

const BN_DAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

function formatShortDay(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return isoDate.slice(5);
  return `${BN_DAYS[dt.getDay()]} ${dt.getDate()}`;
}

export function ForecastMiniChart({ daily }: { daily: DailyForecast[] }) {
  if (!daily.length) return null;
  const maxRain = Math.max(10, ...daily.map((d) => d.precipitationMm));
  const maxTemp = Math.max(32, ...daily.map((d) => d.tempMax));
  const minTemp = Math.min(12, ...daily.map((d) => d.tempMin));
  const tempRange = Math.max(6, maxTemp - minTemp);

  const width = 560;
  const height = 165;
  const padX = 28;
  const plotW = width - padX * 2;
  const step = daily.length > 1 ? plotW / (daily.length - 1) : plotW;

  const tempPoints = daily
    .map((d, i) => {
      const x = padX + i * step;
      const y = 26 + ((maxTemp - d.tempMax) / tempRange) * 76;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[320px] h-auto"
        role="img"
        aria-label="৭ দিনের তাপমাত্রা ও বৃষ্টির পূর্বাভাস চার্ট"
      >
        {/* Subtle horizontal guides */}
        <line x1={padX} y1="26" x2={width - padX} y2="26" stroke="#E6DFD0" strokeDasharray="3 4" />
        <line x1={padX} y1="68" x2={width - padX} y2="68" stroke="#E6DFD0" strokeDasharray="3 4" />
        <line x1={padX} y1="112" x2={width - padX} y2="112" stroke="#D7CEBC" />

        {/* Rain bars */}
        {daily.map((d, i) => {
          const x = padX + i * step;
          const barH = Math.max(2, (d.precipitationMm / maxRain) * 60);
          return (
            <g key={d.date}>
              <rect
                x={x - 10}
                y={112 - barH}
                width="20"
                height={barH}
                rx="5"
                fill={d.precipitationMm >= 20 ? "#1E6B45" : "#8FC2A1"}
                opacity="0.72"
              />
              {d.precipitationMm > 0 && (
                <text
                  x={x}
                  y={108 - barH}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#14452F"
                  fontWeight="600"
                >
                  {Math.round(d.precipitationMm)}mm
                </text>
              )}
              <text
                x={x}
                y="132"
                textAnchor="middle"
                fontSize="10.5"
                fill="#52675C"
                fontWeight="600"
              >
                {formatShortDay(d.date)}
              </text>
              <text
                x={x}
                y="149"
                textAnchor="middle"
                fontSize="9.5"
                fill="#1E6B45"
              >
                {d.windGustMaxKmh} কিমি/ঘ
              </text>
            </g>
          );
        })}

        {/* Max temperature line */}
        <polyline
          fill="none"
          stroke="#D99B16"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={tempPoints}
        />

        {/* Temp dots & labels */}
        {daily.map((d, i) => {
          const x = padX + i * step;
          const y = 26 + ((maxTemp - d.tempMax) / tempRange) * 76;
          return (
            <g key={`t-${d.date}`}>
              <circle cx={x} cy={y} r="4.5" fill="#F2C94C" stroke="#14452F" strokeWidth="1.6" />
              <text
                x={x}
                y={y - 9}
                textAnchor="middle"
                fontSize="10.5"
                fill="#172B21"
                fontWeight="700"
              >
                {d.tempMax}°
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function CycloneComparisonChart({
  history,
  livePeakGustKmh,
  liveRain3dMm,
}: {
  history: CycloneDamageRecord[];
  livePeakGustKmh: number;
  liveRain3dMm: number;
}) {
  const rows = [
    {
      label: "লাইভ ৩ দিনের পূর্বাভাস",
      wind: livePeakGustKmh,
      rain: Math.round(liveRain3dMm),
      isLive: true,
      synthetic: false,
    },
    ...history.map((h) => ({
      label: h.eventName.replace(/\s*\(নমুনা.*?\)\s*/g, ""),
      wind: h.reportedWindKmh ?? 0,
      rain: h.reportedRainMm ?? 0,
      isLive: false,
      synthetic: h.source === "synthetic_demo",
    })),
  ];

  const maxWind = Math.max(80, ...rows.map((r) => r.wind));
  const maxRain = Math.max(100, ...rows.map((r) => r.rain));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-forest" />
          দমকা হাওয়া (কিমি/ঘণ্টা)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-harvest" />
          বৃষ্টিপাত (মিমি)
        </span>
      </div>

      <div className="space-y-3.5">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`rounded-xl border p-3.5 ${
              row.isLive
                ? "border-leaf/40 bg-sage/60"
                : "border-cream-border bg-cream-card"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-sm font-semibold text-ink">{row.label}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  row.isLive
                    ? "bg-leaf text-white"
                    : row.synthetic
                      ? "bg-harvest-soft text-harvest-dark border border-harvest/40"
                      : "bg-sage text-forest"
                }`}
              >
                {row.isLive
                  ? "লাইভ Open-Meteo"
                  : row.synthetic
                    ? "নমুনা ঐতিহাসিক"
                    : "কৃষকের রেকর্ড"}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[11px] text-ink-muted">হাওয়া</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-cream border border-cream-border/70">
                  <div
                    className={`h-full rounded-full transition-all ${
                      row.isLive ? "bg-leaf" : "bg-forest"
                    }`}
                    style={{ width: `${Math.min(100, (row.wind / maxWind) * 100)}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right text-xs font-semibold text-ink">
                  {row.wind} কিমি/ঘ
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[11px] text-ink-muted">বৃষ্টি</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-cream border border-cream-border/70">
                  <div
                    className="h-full rounded-full bg-harvest transition-all"
                    style={{ width: `${Math.min(100, (row.rain / maxRain) * 100)}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right text-xs font-semibold text-ink">
                  {row.rain} মিমি
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
