import { getDistrictById } from "./districts";
import type {
  DailyForecast,
  WeatherRiskFlag,
  WeatherRiskLevel,
  WeatherSnapshot,
} from "./types";

const WEATHER_CACHE = new Map<
  string,
  { expiresAt: number; data: WeatherSnapshot }
>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function wmoCodeToBengali(code: number): string {
  if (code === 0) return "পরিষ্কার আকাশ";
  if (code === 1) return "প্রায় পরিষ্কার আকাশ";
  if (code === 2) return "আংশিক মেঘলা";
  if (code === 3) return "মেঘলা আকাশ";
  if (code === 45 || code === 48) return "কুয়াশাচ্ছন্ন";
  if (code >= 51 && code <= 55) return "গুঁড়ি গুঁড়ি বৃষ্টি";
  if (code >= 56 && code <= 57) return "হিমশীতল গুঁড়ি বৃষ্টি";
  if (code >= 61 && code <= 63) return "হালকা থেকে মাঝারি বৃষ্টি";
  if (code === 65) return "ভারী বৃষ্টি";
  if (code >= 66 && code <= 67) return "হিমশীতল বৃষ্টি";
  if (code >= 80 && code <= 81) return "মাঝারি বৃষ্টির পশলা";
  if (code === 82) return "প্রবল বৃষ্টির পশলা";
  if (code === 95) return "বজ্রসহ বৃষ্টি";
  if (code >= 96 && code <= 99) return "বজ্রঝড় ও শিলাবৃষ্টি";
  return "পরিবর্তনশীল আবহাওয়া";
}

export const CYCLONE_WIND_GUST_THRESHOLD_KMH = 62;
export const CYCLONE_WIND_SPEED_THRESHOLD_KMH = 45;

export interface WeatherRiskEvaluation {
  riskFlags: WeatherRiskFlag[];
  riskLevel: WeatherRiskLevel;
  hasLiveCycloneWarning: boolean;
  cycloneStatusBn: string;
}

/**
 * Pure threshold evaluation function used directly by fetchWeatherForDistrict()
 * and unit tests — keeps production API strictly tied to live Open-Meteo telemetry.
 */
export function evaluateWeatherRisks(params: {
  maxGust3d: number;
  maxWind3d: number;
  totalRain3d: number;
  maxRainDay: number;
  maxTemp3d: number;
  humidity: number;
}): WeatherRiskEvaluation {
  const { maxGust3d, maxWind3d, totalRain3d, maxRainDay, maxTemp3d, humidity } =
    params;

  const riskFlags: WeatherRiskFlag[] = [];
  let riskLevel: WeatherRiskLevel = "none";
  let hasLiveCycloneWarning = false;

  const bump = (level: WeatherRiskLevel) => {
    const order: Record<WeatherRiskLevel, number> = {
      none: 0,
      watch: 1,
      advisory: 2,
      high: 3,
    };
    if (order[level] > order[riskLevel]) riskLevel = level;
  };

  // Transparent threshold rules strictly on verified Open-Meteo telemetry
  if (
    maxGust3d >= CYCLONE_WIND_GUST_THRESHOLD_KMH ||
    maxWind3d >= CYCLONE_WIND_SPEED_THRESHOLD_KMH
  ) {
    hasLiveCycloneWarning = true;
    bump("high");
    riskFlags.push({
      id: "strong-wind-storm",
      level: "high",
      titleBn: "প্রবল দমকা হাওয়ার সতর্কতা (Open-Meteo লাইভ)",
      detailBn: `আগামী ৩ দিনে সর্বোচ্চ দমকা হাওয়া ঘণ্টায় ${Math.round(maxGust3d)} কিমি পর্যন্ত হতে পারে। সরকারি IMD/ব্লক সতর্কতাও মিলিয়ে নিন।`,
      metricLabel: `${Math.round(maxGust3d)} কিমি/ঘণ্টা`,
    });
  } else if (maxGust3d >= 40) {
    bump("watch");
    riskFlags.push({
      id: "moderate-wind",
      level: "watch",
      titleBn: "মাঝারি দমকা হাওয়ার সম্ভাবনা",
      detailBn: `আগামী ৩ দিনে দমকা হাওয়া ঘণ্টায় ${Math.round(maxGust3d)} কিমি পর্যন্ত হতে পারে; ঝুলন্ত ফসল ও পাড়ের চারা নজর রাখুন।`,
      metricLabel: `${Math.round(maxGust3d)} কিমি/ঘণ্টা`,
    });
  }

  if (maxRainDay >= 35 || totalRain3d >= 65) {
    bump(maxRainDay >= 60 ? "high" : "advisory");
    riskFlags.push({
      id: "heavy-rain",
      level: maxRainDay >= 60 ? "high" : "advisory",
      titleBn: "ভারী বৃষ্টির ঝুঁকি ও জল নিকাশ সতর্কতা",
      detailBn: `আগামী ৩ দিনে মোট প্রায় ${totalRain3d.toFixed(1)} মিমি বৃষ্টির পূর্বাভাস আছে। নিচু জমির নিকাশের নালা পরিষ্কার রাখুন।`,
      metricLabel: `${totalRain3d.toFixed(1)} মিমি / ৩ দিন`,
    });
  } else if (totalRain3d >= 15) {
    bump("watch");
    riskFlags.push({
      id: "light-rain",
      level: "watch",
      titleBn: "হালকা থেকে মাঝারি বৃষ্টির সম্ভাবনা",
      detailBn: `আগামী ৩ দিনে প্রায় ${totalRain3d.toFixed(1)} মিমি বৃষ্টি হতে পারে। স্প্রে বা সার দেওয়ার আগে পূর্বাভাস দেখুন।`,
      metricLabel: `${totalRain3d.toFixed(1)} মিমি / ৩ দিন`,
    });
  }

  if (humidity >= 85) {
    bump("watch");
    riskFlags.push({
      id: "high-humidity",
      level: "watch",
      titleBn: "বেশি আর্দ্রতা — পাতায় নজর দিন",
      detailBn: `বাতাসে আর্দ্রতা ${humidity}%। পাতায় শিশির জমে থাকলে দাগ বা ছত্রাকের লক্ষণ নিয়মিত পরীক্ষা করুন।`,
      metricLabel: `${humidity}% আর্দ্রতা`,
    });
  }

  if (maxTemp3d >= 36) {
    bump("advisory");
    riskFlags.push({
      id: "heat-stress",
      level: "advisory",
      titleBn: "তাপমাত্রা বৃদ্ধির পরামর্শ",
      detailBn: `সর্বোচ্চ তাপমাত্রা ${maxTemp3d}°C হতে পারে। সেচ সকাল বা বিকেলে দেওয়া ভালো।`,
      metricLabel: `${maxTemp3d}°C সর্বোচ্চ`,
    });
  }

  const cycloneStatusBn = hasLiveCycloneWarning
    ? "যাচাইকৃত Open-Meteo পূর্বাভাসে তীব্র ঝোড়ো হাওয়া ধরা পড়েছে — সরকারি IMD সতর্কবার্তা অবিলম্বে দেখুন।"
    : "এই মুহূর্তে Open-Meteo লাইভ পূর্বাভাসে কোনো তীব্র চক্রবাত বা ঝড়ের সতর্কতা নেই।";

  return { riskFlags, riskLevel, hasLiveCycloneWarning, cycloneStatusBn };
}

/**
 * Fetches LIVE verified forecast from Open-Meteo (zero API key required).
 * Never fabricates a cyclone warning: wind/rain flags are derived strictly from returned numbers.
 */
export async function fetchWeatherForDistrict(
  districtId: string,
): Promise<WeatherSnapshot> {
  const district = getDistrictById(districtId);
  const now = Date.now();
  const cached = WEATHER_CACHE.get(district.id);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(district.lat));
  url.searchParams.set("longitude", String(district.lon));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m",
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max",
  );
  url.searchParams.set("timezone", "Asia/Kolkata");
  url.searchParams.set("forecast_days", "7");

  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Open-Meteo request failed with status ${res.status}`);
  }

  const raw = (await res.json()) as {
    current: {
      temperature_2m: number;
      relative_humidity_2m: number;
      precipitation: number;
      weather_code: number;
      wind_speed_10m: number;
      wind_gusts_10m: number;
    };
    daily: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_sum: number[];
      precipitation_probability_max: number[];
      wind_speed_10m_max: number[];
      wind_gusts_10m_max: number[];
    };
  };

  const daily: DailyForecast[] = raw.daily.time.map((date, idx) => {
    const code = raw.daily.weather_code[idx] ?? 0;
    return {
      date,
      tempMax: Math.round(raw.daily.temperature_2m_max[idx] ?? 0),
      tempMin: Math.round(raw.daily.temperature_2m_min[idx] ?? 0),
      precipitationMm: Number((raw.daily.precipitation_sum[idx] ?? 0).toFixed(1)),
      precipitationProb: Math.round(
        raw.daily.precipitation_probability_max[idx] ?? 0,
      ),
      windSpeedMaxKmh: Math.round(raw.daily.wind_speed_10m_max[idx] ?? 0),
      windGustMaxKmh: Math.round(raw.daily.wind_gusts_10m_max[idx] ?? 0),
      weatherCode: code,
      conditionBn: wmoCodeToBengali(code),
    };
  });

  const next3 = daily.slice(0, 3);
  const maxGust3d = Math.max(
    raw.current.wind_gusts_10m ?? 0,
    ...next3.map((d) => d.windGustMaxKmh),
  );
  const maxWind3d = Math.max(
    raw.current.wind_speed_10m ?? 0,
    ...next3.map((d) => d.windSpeedMaxKmh),
  );
  const totalRain3d = next3.reduce((sum, d) => sum + d.precipitationMm, 0);
  const maxRainDay = Math.max(...next3.map((d) => d.precipitationMm));
  const maxTemp3d = Math.max(...next3.map((d) => d.tempMax));
  const humidity = Math.round(raw.current.relative_humidity_2m ?? 0);

  const { riskFlags, riskLevel, hasLiveCycloneWarning, cycloneStatusBn } =
    evaluateWeatherRisks({
      maxGust3d,
      maxWind3d,
      totalRain3d,
      maxRainDay,
      maxTemp3d,
      humidity,
    });

  const snapshot: WeatherSnapshot = {
    districtId: district.id,
    districtNameBn: district.nameBn,
    fetchedAt: new Date().toISOString(),
    source: "open-meteo",
    isLiveVerified: true,
    current: {
      temperatureC: Math.round(raw.current.temperature_2m ?? 0),
      humidityPercent: humidity,
      precipitationMm: Number((raw.current.precipitation ?? 0).toFixed(1)),
      windSpeedKmh: Math.round(raw.current.wind_speed_10m ?? 0),
      windGustKmh: Math.round(raw.current.wind_gusts_10m ?? 0),
      weatherCode: raw.current.weather_code ?? 0,
      conditionBn: wmoCodeToBengali(raw.current.weather_code ?? 0),
    },
    daily,
    riskLevel,
    hasLiveCycloneWarning,
    cycloneStatusBn,
    riskFlags,
  };

  WEATHER_CACHE.set(district.id, {
    expiresAt: now + CACHE_TTL_MS,
    data: snapshot,
  });

  return snapshot;
}

export function formatWeatherForPrompt(w: WeatherSnapshot | null): string {
  if (!w) {
    return "Live weather data unavailable right now. Do NOT invent any temperature, rain, or cyclone warning.";
  }
  const forecastLines = w.daily
    .slice(0, 5)
    .map(
      (d) =>
        `- ${d.date}: ${d.conditionBn}, ${d.tempMin}-${d.tempMax}°C, rain ${d.precipitationMm}mm (${d.precipitationProb}%), max wind ${d.windSpeedMaxKmh} km/h, gusts ${d.windGustMaxKmh} km/h`,
    )
    .join("\n");

  return [
    `VERIFIED LIVE WEATHER (Source: Open-Meteo API, fetched ${w.fetchedAt}, district: ${w.districtNameBn}):`,
    `- Current: ${w.current.conditionBn}, ${w.current.temperatureC}°C, humidity ${w.current.humidityPercent}%, rain ${w.current.precipitationMm}mm, wind ${w.current.windSpeedKmh} km/h, gusts ${w.current.windGustKmh} km/h`,
    `- Live cyclone wind threshold triggered: ${w.hasLiveCycloneWarning ? "YES" : "NO"} (${w.cycloneStatusBn})`,
    `- Next 5 days:`,
    forecastLines,
  ].join("\n");
}
