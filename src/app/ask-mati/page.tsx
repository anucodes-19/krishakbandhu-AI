"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  RotateCcw,
  CalendarClock,
  BrainCircuit,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Mic,
  MicOff,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { useFarm } from "@/components/FarmProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  getSpeechLocale,
  mapSpeechError,
  mergeRecognizedTranscript,
} from "@/lib/i18n";
import type {
  AskMatiProvidedHistory,
  ChatMessage,
  DataOrigin,
  NextActionItem,
} from "@/lib/types";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

type VoiceStatus = "idle" | "listening" | "stopped" | "error";

const QUICK_PROMPTS = [
  "আজ আমার জমিতে কী কাজ করা সবচেয়ে জরুরি?",
  "আমার আগের ঘূর্ণিঝড়ের ক্ষতির কথা মনে রেখে আজ কী সাবধানতা নেব?",
  "আমার আগের পাতার দাগ বা লক্ষণের কথা কি আপনার মনে আছে?",
  "আগামী ৩ দিনের বৃষ্টি দেখে সেচ বা স্প্রে করব কি না বলুন।",
];

export default function AskMatiPage() {
  return (
    <AppShell>
      <AskMatiContent />
    </AppShell>
  );
}

function AskMatiContent() {
  const { session, memory, weather, refreshMemory, configStatus } = useFarm();
  const { lang, copy } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedMemoryId, setExpandedMemoryId] = useState<string | null>(null);

  // Ephemeral Web Speech API state — zero audio is recorded or saved.
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const manualStopRef = useRef(false);
  const hadVoiceErrorRef = useRef(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState("");

  const stopVoiceRecognition = (fromUser = false) => {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (fromUser) manualStopRef.current = true;
    try {
      rec.stop();
    } catch {
      // Ignore if recognition already stopped.
    }
  };

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // Ignore cleanup errors.
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  // If the user switches Bengali/English while listening, stop so the next tap uses the new locale.
  useEffect(() => {
    if (voiceStatus === "listening") {
      stopVoiceRecognition(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const handleToggleMic = () => {
    if (voiceStatus === "listening") {
      stopVoiceRecognition(true);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceStatus("error");
      setVoiceMessage(mapSpeechError("unsupported", lang));
      return;
    }

    manualStopRef.current = false;
    hadVoiceErrorRef.current = false;
    setInterimTranscript("");
    setVoiceMessage(null);

    try {
      // Request microphone access ONLY inside this button click handler.
      const rec = new Ctor();
      rec.lang = getSpeechLocale(lang);
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        setVoiceStatus("listening");
        setVoiceMessage(copy.micListening);
      };

      rec.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? "";
          if (result.isFinal) {
            finalChunk += ` ${text}`;
          } else {
            interimChunk += ` ${text}`;
          }
        }
        if (finalChunk.trim()) {
          setInput((prev) => mergeRecognizedTranscript(prev, finalChunk));
        }
        setInterimTranscript(interimChunk.trim());
      };

      rec.onerror = (event) => {
        hadVoiceErrorRef.current = true;
        setInterimTranscript("");
        const code = event?.error ?? "unknown";
        setVoiceStatus(code === "aborted" && manualStopRef.current ? "stopped" : "error");
        setVoiceMessage(
          code === "aborted" && manualStopRef.current
            ? copy.micStopped
            : mapSpeechError(code, lang),
        );
      };

      rec.onend = () => {
        recognitionRef.current = null;
        setInterimTranscript("");
        if (!hadVoiceErrorRef.current) {
          setVoiceStatus("stopped");
          setVoiceMessage(copy.micStopped);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      recognitionRef.current = null;
      setVoiceStatus("error");
      setVoiceMessage(mapSpeechError("unknown", lang));
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (voiceStatus === "listening") {
      stopVoiceRecognition(true);
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = (await res.json()) as {
        replyBn?: string;
        nextAction?: NextActionItem | null;
        briefingUsed?: string;
        briefingUnavailable?: boolean;
        providedHistory?: AskMatiProvidedHistory;
        weatherSummary?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "মাটি এখন উত্তর দিতে পারছে না।");
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.replyBn ?? "",
        createdAt: new Date().toISOString(),
        nextAction: data.nextAction ?? null,
        recalledBriefing: data.briefingUsed,
        briefingUnavailable: data.briefingUnavailable,
        providedHistory: data.providedHistory,
        weatherSummary: data.weatherSummary,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      void refreshMemory();
    } catch {
      setError("নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।");
    } finally {
      setSending(false);
    }
  };

  // Clears ONLY local visible chat messages so judges can verify Geniffy persistence across sessions.
  const startNewSession = () => {
    if (voiceStatus === "listening") {
      stopVoiceRecognition(true);
    }
    setMessages([]);
    setError(null);
    setExpandedMemoryId(null);
    setVoiceStatus("idle");
    setVoiceMessage(null);
    setInterimTranscript("");
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-sage-border bg-cream-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <MatiMascot mood={sending ? "thinking" : "welcome"} size={60} />
          <div>
            <h1 className="text-xl font-bold text-forest">
              {copy.askMatiTitle}
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              {copy.askMatiSubtitle}
            </p>
          </div>
        </div>

        <button
          onClick={startNewSession}
          className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-xl border border-leaf/40 bg-sage/60 hover:bg-sage px-3.5 py-2 text-xs font-semibold text-forest transition cursor-pointer"
          title={copy.newSessionTitle}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {copy.newSessionBtn}
        </button>
      </div>

      {/* Live context strip */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-forest text-cream px-2.5 py-1 font-medium">
          <BrainCircuit className="h-3 w-3 text-harvest" />
          Geniffy Space: {session?.farmerId ?? "—"} ({memory?.totalMemories ?? 0} স্মৃতি)
        </span>
        {weather && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sage text-forest px-2.5 py-1 font-medium">
            Open-Meteo লাইভ: {weather.current.temperatureC}°C • {weather.current.conditionBn} • দমকা হাওয়া {weather.current.windGustKmh} কিমি/ঘ
          </span>
        )}
        {configStatus && !configStatus.geminiConfigured && (
          <span className="rounded-full bg-harvest-soft text-harvest-dark px-2.5 py-1 font-semibold">
            Gemini API key অনুপস্থিত
          </span>
        )}
      </div>

      {/* Chat Container */}
      <div className="rounded-2xl border border-cream-border bg-cream-card shadow-xs flex flex-col min-h-[460px] max-h-[68vh]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.length === 0 && (
            <div className="py-8 flex flex-col items-center text-center">
              <MatiMascot mood="happy" size={88} />
              <p className="text-base font-bold text-forest mt-3">
                কী জানতে চান বলুন, আমি আপনার খামারের ইতিহাস মনে রেখে উত্তর দেব!
              </p>
              <p className="text-xs text-ink-muted mt-1 max-w-md">
                নতুন সেশনে এসেও পরীক্ষা করতে পারেন — আগে যা বলেছেন বা ফসল চিকিৎসকে লিখেছেন, আমি তা Geniffy থেকে ফিরিয়ে আনব।
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-5 w-full max-w-2xl">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => void sendMessage(q)}
                    className="text-left rounded-xl border border-sage-border bg-sage/40 hover:bg-sage px-3.5 py-2.5 text-xs font-medium text-forest transition cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 inline mr-1.5 text-leaf" />
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <MatiMascot mood="remember" size={38} className="mt-1" />
              )}
              <div
                className={`max-w-[85%] sm:max-w-[75%] space-y-2 ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-forest text-white rounded-tr-sm"
                      : "bg-sage/70 border border-sage-border text-ink rounded-tl-sm"
                  }`}
                >
                  {msg.content}
                </div>

                {/* Mandatory One Clear Next Action & Due Date card */}
                {msg.role === "assistant" && msg.nextAction && (
                  <div className="rounded-xl border border-harvest/70 bg-harvest-soft/85 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 font-bold text-harvest-dark mb-1">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        পরবর্তী একটি করণীয়
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-forest">
                        তারিখ: {msg.nextAction.dueDate}
                      </span>
                    </div>
                    <p className="font-semibold text-ink">{msg.nextAction.actionBn}</p>
                    {msg.nextAction.reasonBn && (
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        কারণ: {msg.nextAction.reasonBn}
                      </p>
                    )}
                  </div>
                )}

                {/* Collapsible "Farm history provided to Mati" drawer */}
                {msg.role === "assistant" &&
                  (msg.providedHistory !== undefined ||
                    msg.recalledBriefing !== undefined) && (() => {
                    const history = msg.providedHistory;
                    const isExpanded = expandedMemoryId === msg.id;
                    const hasRetrievalError = history
                      ? !history.geniffyConfigured ||
                        Boolean(history.retrievalError) ||
                        history.briefingUnavailable ||
                        history.listUnavailable
                      : Boolean(msg.briefingUnavailable);
                    const briefingText = history
                      ? history.briefingText
                      : (msg.recalledBriefing ?? "");
                    const symptoms = history?.openSymptoms ?? [];
                    const cyclones = history?.cycloneRecords ?? [];
                    const hasAnyRecords =
                      Boolean(briefingText.trim()) ||
                      symptoms.length > 0 ||
                      cyclones.length > 0;

                    const sourceLabel = (source: DataOrigin | undefined) => {
                      if (!source) return null;
                      switch (source) {
                        case "synthetic_demo":
                          return copy.askMatiHistorySourceSynthetic;
                        case "ai_advisory":
                          return copy.askMatiHistorySourceAi;
                        case "live_weather":
                          return copy.askMatiHistorySourceWeather;
                        case "farmer_reported":
                          return copy.askMatiHistorySourceFarmer;
                        default:
                          return null;
                      }
                    };

                    return (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMemoryId((prev) =>
                              prev === msg.id ? null : msg.id,
                            )
                          }
                          aria-expanded={isExpanded}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-leaf hover:underline cursor-pointer"
                        >
                          <BrainCircuit className="h-3 w-3" />
                          {copy.askMatiHistoryToggle}
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                        {isExpanded && (
                          <div className="mt-1.5 rounded-xl bg-white border border-cream-border p-3 text-[11px] text-ink space-y-2.5 max-h-72 overflow-y-auto">
                            {/* Disclaimer + Farmer / Plot */}
                            <p className="text-[10px] text-ink-muted leading-snug">
                              {copy.askMatiHistoryDisclaimer}
                            </p>

                            {history && (
                              <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-cream/60 border border-cream-border px-2.5 py-1.5 text-[11px]">
                                <span>
                                  <strong className="text-forest">
                                    {copy.askMatiHistoryFarmer}:
                                  </strong>{" "}
                                  {history.farmerName ?? copy.askMatiHistoryUnavailable}
                                  {history.farmerId ? ` (${history.farmerId})` : ""}
                                </span>
                                <span>
                                  <strong className="text-forest">
                                    {copy.askMatiHistoryPlot}:
                                  </strong>{" "}
                                  {history.plotName ?? copy.askMatiHistoryUnavailable}
                                </span>
                              </div>
                            )}

                            {/* Separate Retrieval Error State */}
                            {hasRetrievalError && (
                              <div
                                role="alert"
                                className="rounded-lg border border-gamcha/40 bg-red-50 px-2.5 py-2 text-[11px] text-gamcha space-y-1"
                              >
                                <p className="font-semibold">
                                  {copy.askMatiHistoryErrorTitle}
                                </p>
                                {history && !history.geniffyConfigured ? (
                                  <p>{copy.askMatiHistoryNotConfigured}</p>
                                ) : (
                                  <>
                                    {(history?.briefingUnavailable ??
                                      msg.briefingUnavailable) && (
                                      <p>{copy.askMatiHistoryBriefingFailed}</p>
                                    )}
                                    {history?.listUnavailable && (
                                      <p>{copy.askMatiHistoryListFailed}</p>
                                    )}
                                    {history?.retrievalError && (
                                      <p className="opacity-90 break-words">
                                        {history.retrievalError}
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>
                            )}

                            {/* Clear Empty State (only when retrieval succeeded) */}
                            {!hasRetrievalError && !hasAnyRecords && (
                              <p className="text-ink-muted py-1">
                                {copy.askMatiHistoryEmpty}
                              </p>
                            )}

                            {/* Open Crop Symptom Records passed to Gemini */}
                            {symptoms.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="font-bold text-forest">
                                  {copy.askMatiHistorySymptomsTitle} ({symptoms.length})
                                </p>
                                <ul className="space-y-1.5">
                                  {symptoms.map((s) => {
                                    const src = sourceLabel(s.source);
                                    return (
                                      <li
                                        key={s.id}
                                        className="rounded-lg border border-sage-border bg-sage/35 p-2 space-y-0.5"
                                      >
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                                          {s.date && (
                                            <span className="font-semibold text-forest">
                                              {copy.askMatiHistoryDateLabel}: {s.date}
                                            </span>
                                          )}
                                          {src && (
                                            <span
                                              className={`rounded-full px-1.5 py-0.5 font-semibold ${
                                                s.source === "synthetic_demo"
                                                  ? "bg-harvest-soft text-harvest-dark"
                                                  : "bg-white text-forest border border-sage-border"
                                              }`}
                                            >
                                              {copy.askMatiHistorySourceLabel}: {src}
                                            </span>
                                          )}
                                          {s.plot && (
                                            <span className="text-ink-muted">
                                              {copy.askMatiHistoryPlot}: {s.plot}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-ink">
                                          <strong className="text-forest">{s.crop}:</strong>{" "}
                                          {s.symptom}
                                        </p>
                                        <p className="text-[10px] text-ink-muted">
                                          {copy.askMatiHistoryTreatmentLabel}:{" "}
                                          {s.reportedTreatment ||
                                            copy.askMatiHistoryNoneReported}
                                        </p>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}

                            {/* Cyclone Damage Records passed to Gemini */}
                            {cyclones.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="font-bold text-forest">
                                  {copy.askMatiHistoryCyclonesTitle} ({cyclones.length})
                                </p>
                                <ul className="space-y-1.5">
                                  {cyclones.map((c) => {
                                    const src = sourceLabel(c.source);
                                    return (
                                      <li
                                        key={c.id}
                                        className="rounded-lg border border-harvest/50 bg-harvest-soft/40 p-2 space-y-0.5"
                                      >
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                                          {c.date && (
                                            <span className="font-semibold text-harvest-dark">
                                              {copy.askMatiHistoryDateLabel}: {c.date}
                                            </span>
                                          )}
                                          {src && (
                                            <span className="rounded-full bg-white text-harvest-dark px-1.5 py-0.5 font-semibold border border-harvest/40">
                                              {copy.askMatiHistorySourceLabel}: {src}
                                            </span>
                                          )}
                                          {c.plot && (
                                            <span className="text-ink-muted">
                                              {copy.askMatiHistoryPlot}: {c.plot}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-ink">
                                          <strong className="text-forest">{c.eventName}:</strong>{" "}
                                          {c.damageSummary}
                                        </p>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}

                            {/* Geniffy briefing() text passed to Gemini */}
                            {briefingText.trim() && (
                              <div className="space-y-1">
                                <p className="font-bold text-forest">
                                  {copy.askMatiHistoryBriefingTitle}
                                </p>
                                <pre className="rounded-lg bg-cream/50 border border-cream-border p-2.5 text-[11px] text-ink-muted whitespace-pre-wrap font-sans max-h-40 overflow-y-auto">
                                  {briefingText}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-3">
              <MatiMascot mood="thinking" size={38} />
              <div className="rounded-2xl bg-sage/60 border border-sage-border px-4 py-2.5 text-xs font-medium text-forest">
                মাটি আপনার Geniffy স্মৃতি ও লাইভ আবহাওয়া মিলিয়ে ভাবছে...
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-gamcha/40 bg-red-50 px-4 py-3 text-xs text-gamcha">
              {error}
            </div>
          )}
        </div>

        {/* Input Form */}
        <div className="border-t border-cream-border bg-white rounded-b-2xl p-3 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.askMatiInputPlaceholder}
              className="flex-1 min-w-0 rounded-xl border border-cream-border bg-cream/60 px-4 py-2.5 text-sm focus:outline-none focus:border-leaf"
              disabled={sending}
            />
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={sending}
              aria-pressed={voiceStatus === "listening"}
              aria-label={
                voiceStatus === "listening" ? copy.micStopLabel : copy.micStartLabel
              }
              title={
                voiceStatus === "listening" ? copy.micStopLabel : copy.micStartLabel
              }
              className={`shrink-0 inline-flex items-center justify-center rounded-xl px-3 py-2.5 text-sm font-semibold transition disabled:opacity-50 cursor-pointer border ${
                voiceStatus === "listening"
                  ? "bg-gamcha text-white border-gamcha animate-pulse"
                  : "bg-sage/70 hover:bg-sage text-forest border-sage-border"
              }`}
            >
              {voiceStatus === "listening" ? (
                <MicOff className="h-4.5 w-4.5" />
              ) : (
                <Mic className="h-4.5 w-4.5" />
              )}
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-forest hover:bg-leaf text-white px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{copy.sendBtn}</span>
            </button>
          </form>

          {/* Voice status feedback (never stores audio) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
            {voiceMessage ? (
              <p
                role="status"
                aria-live="polite"
                className={
                  voiceStatus === "error"
                    ? "text-gamcha font-medium"
                    : voiceStatus === "listening"
                      ? "text-leaf font-semibold"
                      : "text-ink-muted font-medium"
                }
              >
                {voiceMessage}
                {interimTranscript
                  ? ` (${copy.micInterimPrefix} “${interimTranscript}”)`
                  : ""}
              </p>
            ) : (
              <p className="text-ink-muted">{copy.micPrivacyNote}</p>
            )}
            <span className="text-[10px] font-semibold uppercase tracking-wide text-forest/75">
              {getSpeechLocale(lang)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
