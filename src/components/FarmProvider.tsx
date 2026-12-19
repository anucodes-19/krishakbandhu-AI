"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type {
  FarmMemoryBundle,
  RegisteredFarmerSummary,
  WeatherSnapshot,
} from "@/lib/types";
import type { FarmerSession } from "@/lib/auth";

export interface ConfigStatus {
  geniffyConfigured: boolean;
  geminiConfigured: boolean;
  sessionSecretConfigured?: boolean;
  sessionSecretError?: string | null;
  weatherSource: "open-meteo";
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface FarmContextValue {
  session: FarmerSession | null;
  registeredFarmers: RegisteredFarmerSummary[];
  registryError: string | null;
  memory: FarmMemoryBundle | null;
  memoryError: string | null;
  weather: WeatherSnapshot | null;
  configStatus: ConfigStatus | null;
  loading: boolean;
  refreshing: boolean;
  errorBanner: string | null;
  setErrorBanner: (msg: string | null) => void;
  refreshAll: () => Promise<void>;
  refreshMemory: () => Promise<void>;
  refreshWeather: (districtId?: string) => Promise<void>;
  loginDemoFarmer: (farmerId: string) => Promise<ActionResult>;
  loginExistingFarmer: (farmerId: string) => Promise<ActionResult>;
  createCustomFarmer: (input: {
    name: string;
    village: string;
    districtId: string;
    crop: string;
    plotName: string;
  }) => Promise<ActionResult>;
  logout: () => Promise<void>;
  seedSyntheticDemo: () => Promise<void>;
}

const FarmContext = createContext<FarmContextValue | null>(null);

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<FarmerSession | null>(null);
  const [registeredFarmers, setRegisteredFarmers] = useState<
    RegisteredFarmerSummary[]
  >([]);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [memory, setMemory] = useState<FarmMemoryBundle | null>(null);
  const [memoryError, setMemoryError] = useState<string | null>(null);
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
    setMemoryError(null);
    try {
      const res = await fetch("/api/memory", { cache: "no-store" });
      if (res.status === 401) {
        setMemory(null);
        return;
      }

      const payload = (await res.json()) as Partial<FarmMemoryBundle> & {
        error?: string;
      };

      // Never treat a failed HTTP response as an empty memory space!
      if (!res.ok) {
        const msg =
          payload.error ??
          `Geniffy মেমোরি লোড করা যায়নি (HTTP ${res.status})।`;
        setMemory(null);
        setMemoryError(msg);
        setErrorBanner(msg);
        return;
      }

      const bundle = payload as FarmMemoryBundle;
      setMemory(bundle);
      if (bundle.connectionStatus === "error" && bundle.error) {
        setMemoryError(bundle.error);
      }
    } catch {
      const msg = "Geniffy মেমোরি সার্ভারের সঙ্গে সংযোগ করা যায়নি।";
      setMemory(null);
      setMemoryError(msg);
      setErrorBanner(msg);
    }
  }, []);

  const loadSessionAndData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      const data = (await res.json()) as {
        session: FarmerSession | null;
        registeredFarmers?: RegisteredFarmerSummary[];
        registryError?: string;
        config: ConfigStatus;
      };
      setConfigStatus(data.config);
      setRegisteredFarmers(data.registeredFarmers ?? []);
      setRegistryError(data.registryError ?? null);
      setSession(data.session);

      if (data.config?.sessionSecretConfigured === false && data.config.sessionSecretError) {
        setErrorBanner(data.config.sessionSecretError);
      }

      if (data.session) {
        await Promise.all([
          fetchMemory(),
          fetchWeather(data.session.districtId),
        ]);
      } else {
        setMemory(null);
        setMemoryError(null);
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
    async (farmerId: string): Promise<ActionResult> => {
      setErrorBanner(null);
      setLoading(true);
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "demo", farmerId }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          const msg = data.error ?? "প্রবেশ করতে সমস্যা হয়েছে।";
          setErrorBanner(msg);
          return { ok: false, error: msg };
        }
        await loadSessionAndData();
        return { ok: true };
      } catch {
        const msg = "নেটওয়ার্ক সমস্যা — প্রবেশ করা যায়নি।";
        setErrorBanner(msg);
        return { ok: false, error: msg };
      } finally {
        setLoading(false);
      }
    },
    [loadSessionAndData],
  );

  const loginExistingFarmer = useCallback(
    async (farmerId: string): Promise<ActionResult> => {
      setErrorBanner(null);
      setLoading(true);
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "existing", farmerId }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          const msg = data.error ?? "সংরক্ষিত কৃষক প্রোফাইল খোলা যায়নি।";
          setErrorBanner(msg);
          return { ok: false, error: msg };
        }
        await loadSessionAndData();
        return { ok: true };
      } catch {
        const msg = "নেটওয়ার্ক সমস্যা — কৃষক প্রোফাইল খোলা যায়নি।";
        setErrorBanner(msg);
        return { ok: false, error: msg };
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
    }): Promise<ActionResult> => {
      setErrorBanner(null);
      setLoading(true);
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "custom", ...input }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          const msg =
            data.error ?? "নতুন কৃষক প্রোফাইল Geniffy-তে সংরক্ষণ করা যায়নি।";
          setErrorBanner(msg);
          return { ok: false, error: msg };
        }
        await loadSessionAndData();
        return { ok: true };
      } catch {
        const msg = "নেটওয়ার্ক সমস্যা — নতুন কৃষক তৈরি করা যায়নি।";
        setErrorBanner(msg);
        return { ok: false, error: msg };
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
    setMemoryError(null);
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
        registeredFarmers,
        registryError,
        memory,
        memoryError,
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
        loginExistingFarmer,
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
