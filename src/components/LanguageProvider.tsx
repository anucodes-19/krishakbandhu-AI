"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  UI_COPY,
  UI_LANGUAGE_STORAGE_KEY,
  normalizeUiLanguage,
  type UiLanguage,
} from "@/lib/i18n";

interface LanguageContextValue {
  lang: UiLanguage;
  setLang: (lang: UiLanguage) => void;
  toggleLang: () => void;
  copy: (typeof UI_COPY)[UiLanguage];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Always start on Bengali ("bn") for SSR/hydration consistency.
  const [lang, setLangState] = useState<UiLanguage>("bn");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
      if (saved === "bn" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // Ignore storage access errors in restricted browsers.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: UiLanguage) => {
    const normalized = normalizeUiLanguage(next);
    setLangState(normalized);
    try {
      window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: UiLanguage = prev === "bn" ? "en" : "bn";
      try {
        window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors.
      }
      return next;
    });
  }, []);

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, toggleLang, copy: UI_COPY[lang] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return ctx;
}
