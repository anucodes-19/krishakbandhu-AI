"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { FarmMemoryBundle, WeatherSnapshot } from "@/lib/types";
import type { FarmerSession } from "@/lib/auth";

export interface ConfigStatus {
  geniffyConfigured: boolean;
  geminiConfigured: boolean;
  weatherSource: "open-meteo";
}

interface FarmContextValue {
  session: FarmerSession | null;
  memory: FarmMemoryBundle | null;
  weather: WeatherSnapshot | null;
  configStatus: ConfigStatus | null;
  loading: boolean;
  refreshing: boolean;
  errorBanner: string | null;
  setErrorBanner: (msg: string | null) => void;
  refreshAll: () => Promise<void>;
  refreshMemory: () => Promise<void>;
  refreshWeather: (districtId?: string) => Promise<void>;
  loginDemoFarmer: (farmerId: string) => Promise<void>;
  createCustomFarmer: (input: {
    name: string;
    village: string;
    districtId: string;
    crop: string;
    plotName: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  seedSyntheticDemo: () => Promise<void>;
}

const FarmContext = createContext<FarmContextValue | null>(null);

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<FarmerSession | null>(null);
  const [memory, setMemory] = useState<FarmMemoryBundle | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [configStatus, setConfigStatus] = useState<ConfigStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const fetchWeather = useCallback(async (districtId: string) => {
    try {
      const res = await fetch(
        `/api/weather?districtId=${encodeURIComponent(districtId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json()) as { weather: WeatherSnapshot };
      setWeather(data.weather);
    } catch {
      // Leave weather null; UI honestly displays unavailable state.
    }
  }, []);

  const fetchMemory = useCallback(async () => {
    try {
      const res = await fetch("/api/memory", { cache: "no-store" });
      if (res.status === 401) {
        setMemory(null);
        return;
      }
      const data = (await res.json()) as FarmMemoryBundle;
      setMemory(data);
    } catch {
      setErrorBanner("Geniffy মেমোরি লোড করা যায়নি।");
    }
  }, []);

  const loadSessionAndData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      const data = (await res.json()) as {
        session: FarmerSession | null;
        config: ConfigStatus;
      };
      setConfigStatus(data.config);
      setSession(data.session);

      if (data.session) {
        await Promise.all([
          fetchMemory(),
          fetchWeather(data.session.districtId),
        ]);
      } else {
        setMemory(null);
        setWeather(null);
      }
    } catch {
      setErrorBanner("সেশন লোড করতে সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }, [fetchMemory, fetchWeather]);

  useEffect(() => {
    void loadSessionAndData();
  }, [loadSessionAndData]);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    setErrorBanner(null);
    try {
      await loadSessionAndData();
    } finally {
      setRefreshing(false);
    }
  }, [loadSessionAndData]);

  const refreshMemory = useCallback(async () => {
    await fetchMemory();
  }, [fetchMemory]);

  const refreshWeather = useCallback(
    async (districtId?: string) => {
      const target = districtId ?? session?.districtId;
      if (target) await fetchWeather(target);
    },
    [fetchWeather, session?.districtId],
  );

  const loginDemoFarmer = useCallback(
    async (farmerId: string) => {
      setErrorBanner(null);
      setLoading(true);
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "demo", farmerId }),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          setErrorBanner(err.error ?? "প্রবেশ করতে সমস্যা হয়েছে।");
          return;
        }
        await loadSessionAndData();
      } finally {
        setLoading(false);
      }
    },
    [loadSessionAndData],
  );

  const createCustomFarmer = useCallback(
    async (input: {
      name: string;
      village: string;
      districtId: string;
      crop: string;
      plotName: string;
    }) => {
      setErrorBanner(null);
      setLoading(true);
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "custom", ...input }),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          setErrorBanner(err.error ?? "নতুন কৃষক তৈরি করা যায়নি।");
          return;
        }
        await loadSessionAndData();
      } finally {
        setLoading(false);
      }
    },
    [loadSessionAndData],
  );

  const logout = useCallback(async () => {
    await fetch("/api/session", { method: "DELETE" });
    setSession(null);
    setMemory(null);
    setWeather(null);
  }, []);

  const seedSyntheticDemo = useCallback(async () => {
    setErrorBanner(null);
    setRefreshing(true);
    try {
      const res = await fetch("/api/memory/seed", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErrorBanner(data.error ?? "নমুনা ডেটা লোড করা যায়নি।");
        return;
      }
      await fetchMemory();
    } finally {
      setRefreshing(false);
    }
  }, [fetchMemory]);

  return (
    <FarmContext.Provider
      value={{
        session,
        memory,
        weather,
        configStatus,
        loading,
        refreshing,
        errorBanner,
        setErrorBanner,
        refreshAll,
        refreshMemory,
        refreshWeather,
        loginDemoFarmer,
        createCustomFarmer,
        logout,
        seedSyntheticDemo,
      }}
    >
      {children}
    </FarmContext.Provider>
  );
}

export function useFarm() {
  const ctx = useContext(FarmContext);
  if (!ctx) {
    throw new Error("useFarm must be used inside FarmProvider");
  }
  return ctx;
}
