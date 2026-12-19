"use client";

import React, { useState } from "react";
import {
  BrainCircuit,
  Trash2,
  Database,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Pencil,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { useFarm } from "@/components/FarmProvider";

export default function MemoryCentrePage() {
  return (
    <AppShell>
      <MemoryCentreContent />
    </AppShell>
  );
}

function MemoryCentreContent() {
  const {
    session,
    memory,
    memoryError,
    configStatus,
    refreshMemory,
    seedSyntheticDemo,
    refreshing,
  } = useFarm();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleCorrectMemory = async (memoryId: string) => {
    const numericId = Number(memoryId);
    if (!Number.isFinite(numericId) || !editingText.trim()) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/memory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryId: numericId, text: editingText.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "সংশোধন করা যায়নি।" });
        return;
      }
      setEditingId(null);
      setEditingText("");
      await refreshMemory();
      setFeedback({
        type: "ok",
        text: "পুরনো তথ্য Geniffy-তে সংশোধিত হয়েছে — আগের ভুল স্মৃতি আর ব্যবহার হবে না।",
      });
    } catch {
      setFeedback({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteMemory = async (memoryId: string) => {
    const numericId = Number(memoryId);
    if (!Number.isFinite(numericId)) return;
    setFeedback(null);
    try {
      const res = await fetch("/api/memory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryId: numericId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "স্মৃতি মুছে ফেলা যায়নি।" });
        return;
      }
      await refreshMemory();
      setFeedback({ type: "ok", text: "নির্বাচিত স্মৃতিটি Geniffy থেকে মুছে ফেলা হয়েছে।" });
    } catch {
      setFeedback({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    }
  };

  const handleForgetMe = async () => {
    setForgetting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/memory/forget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "স্মৃতি মুছে ফেলা যায়নি।" });
        return;
      }
      setConfirmOpen(false);
      await refreshMemory();
      setFeedback({
        type: "ok",
        text: "আপনার Geniffy মেমোরি স্পেস সম্পূর্ণভাবে মুছে ফেলা হয়েছে (Forget Me সফল)।",
      });
    } catch {
      setFeedback({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    } finally {
      setForgetting(false);
    }
  };

  const items = memory?.provenanceItems ?? [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-sage-border bg-cream-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MatiMascot mood="remember" size={72} />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-forest flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-leaf" />
              স্মৃতি কেন্দ্র (Memory Centre)
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
              মাটি আপনার সম্পর্কে কী মনে রেখেছে, তথ্যগুলো কোথা থেকে এসেছে — সব এখানে পরিষ্কারভাবে দেখুন এবং চাইলে এক ক্লিকে মুছে ফেলুন।
            </p>
          </div>
        </div>

        <button
          onClick={() => void refreshMemory()}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-leaf/40 bg-sage/60 hover:bg-sage px-3.5 py-2 text-xs font-semibold text-forest cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          রিফ্রেশ করুন
        </button>
      </div>

      {(memoryError || memory?.error) && (
        <div className="rounded-xl border border-gamcha/40 bg-red-50 px-4 py-3 text-sm text-gamcha flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Geniffy থেকে স্মৃতি লোড করা যায়নি (এটি খালি মেমোরি স্পেস নয়)
            </p>
            <p className="text-xs mt-0.5">{memoryError ?? memory?.error}</p>
          </div>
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

      {/* Space Metadata + Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-cream-border bg-cream-card p-4">
          <p className="text-xs text-ink-muted">সক্রিয় Geniffy Space</p>
          <p className="text-sm font-bold text-forest mt-1 break-all">
            {memory?.spaceName ?? `krishigonhelp_${session?.farmerId ?? ""}`}
          </p>
          <p className="text-[11px] text-ink-muted mt-1">
            প্রতিটি কৃষকের স্মৃতি সম্পূর্ণ আলাদা স্পেসে থাকে।
          </p>
        </div>

        <div className="rounded-2xl border border-cream-border bg-cream-card p-4">
          <p className="text-xs text-ink-muted">মোট সংরক্ষিত স্মৃতি</p>
          <p className="text-2xl font-bold text-forest mt-1">
            {memoryError || memory?.listUnavailable ? "—" : (memory?.totalMemories ?? 0)}
          </p>
          <p
            className={`text-[11px] mt-1 font-medium ${
              memory?.connectionStatus === "connected"
                ? "text-leaf"
                : memory?.connectionStatus === "error" || memoryError
                  ? "text-gamcha"
                  : memory?.connectionStatus === "not_configured"
                    ? "text-harvest-dark"
                    : "text-ink-muted"
            }`}
          >
            Geniffy সংযোগ:{" "}
            {memory?.connectionStatus === "connected"
              ? "সক্রিয়"
              : memory?.connectionStatus === "error" || memoryError
                ? "সংযোগ ত্রুটি"
                : memory?.connectionStatus === "not_configured"
                  ? "Key অনুপস্থিত"
                  : "যাচাই হচ্ছে..."}
          </p>
        </div>

        <div className="rounded-2xl border border-gamcha/30 bg-red-50/50 p-4 flex flex-col justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-gamcha">গোপনীয়তা নিয়ন্ত্রণ</p>
            <p className="text-[11px] text-ink-muted mt-0.5">
              এই খামারের সব স্মৃতি Geniffy থেকে স্থায়ীভাবে মুছে ফেলতে পারেন।
            </p>
          </div>
          <button
            onClick={() => setConfirmOpen(true)}
            disabled={!configStatus?.geniffyConfigured}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gamcha hover:brightness-95 text-white px-3 py-2 text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            আমাকে ভুলে যান (Forget Me)
          </button>
        </div>
      </div>

      {/* Live Geniffy briefing() preview */}
      <section className="rounded-2xl border border-sage-border bg-cream-card p-5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-forest flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-leaf" />
            Geniffy <code>briefing()</code> — মাটি এখন কী মনে রেখেছে
          </h2>
          {session?.isSyntheticDemo && configStatus?.geniffyConfigured && (
            <button
              onClick={() => void seedSyntheticDemo()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-leaf bg-sage/40 hover:bg-sage px-3 py-1.5 text-[11px] font-semibold text-forest cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              নমুনা ইতিহাস লোড করুন
            </button>
          )}
        </div>
        <pre className="rounded-xl border border-cream-border bg-white p-4 text-xs text-ink whitespace-pre-wrap font-sans leading-relaxed max-h-64 overflow-y-auto">
          {memory?.briefingUnavailable && configStatus?.geniffyConfigured
            ? "Geniffy ব্রিফিং এই মুহূর্তে লোড করা যায়নি (সংযোগ বা সার্ভার ত্রুটি)। এটি খালি মেমোরি স্পেস নয় — অনুগ্রহ করে একটু পর রিফ্রেশ করুন।"
            : memory?.briefingText ||
              (configStatus?.geniffyConfigured
                ? "(এই স্পেসে এখনও কোনো স্মৃতি সংরক্ষিত নেই। আমার খামার, ডায়েরি, ফসল চিকিৎসক বা মাটিকে জিজ্ঞেস করুন থেকে তথ্য যোগ করুন।)"
                : "Geniffy API key কনফিগার করা হয়নি (.env.local-এ GENIFFY_API_KEY যোগ করুন)।")}
        </pre>
      </section>

      {/* Provenance Breakdown */}
      <section className="rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-forest">
          তথ্যের উৎস ও বিবরণ (Provenance — {items.length})
        </h2>

        {memoryError || memory?.listUnavailable ? (
          <p className="text-xs text-gamcha py-4">
            Geniffy API ত্রুটির কারণে সংরক্ষিত মেমোরি তালিকা দেখানো যাচ্ছে না — অনুগ্রহ করে রিফ্রেশ করুন।
          </p>
        ) : items.length === 0 ? (
          <p className="text-xs text-ink-muted py-4">
            কোনো সংরক্ষিত মেমোরি আইটেম পাওয়া যায়নি।
          </p>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-cream-border bg-white p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-forest text-cream px-2.5 py-0.5 text-[10px] font-semibold">
                      {item.originLabelBn}
                    </span>
                    <span className="text-xs font-semibold text-leaf">{item.date}</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      item.source === "synthetic_demo"
                        ? "bg-harvest-soft text-harvest-dark"
                        : item.source === "ai_advisory"
                          ? "bg-amber-100 text-amber-900 border border-amber-300"
                          : "bg-sage text-forest"
                    }`}
                  >
                    {item.source === "synthetic_demo"
                      ? "নমুনা ডেটা (Synthetic)"
                      : item.source === "ai_advisory"
                        ? "এআই পরামর্শ (AI Advisory)"
                        : "কৃষকের প্রদত্ত তথ্য"}
                  </span>
                </div>

                {editingId === item.geniffyMemoryId && item.geniffyMemoryId ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full rounded-lg border border-leaf/50 bg-cream/60 px-3 py-2 text-xs focus:outline-none focus:border-forest"
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={savingEdit || !editingText.trim()}
                        onClick={() => void handleCorrectMemory(item.geniffyMemoryId!)}
                        className="rounded-lg bg-forest hover:bg-leaf text-white px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {savingEdit ? "সেভ হচ্ছে..." : "সংশোধন সংরক্ষণ করুন"}
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(null);
                          setEditingText("");
                        }}
                        className="rounded-lg border border-cream-border px-3 py-1.5 text-[11px] text-ink-muted cursor-pointer"
                      >
                        বাতিল
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <p className="text-sm text-ink flex-1">{item.summary}</p>
                    {item.geniffyMemoryId && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => {
                            setEditingId(item.geniffyMemoryId!);
                            setEditingText(item.summary);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-sage-border bg-sage/40 hover:bg-sage px-2 py-1 text-[10px] font-semibold text-forest cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          সংশোধন
                        </button>
                        <button
                          onClick={() => void handleDeleteMemory(item.geniffyMemoryId!)}
                          title="এই স্মৃতিটি মুছুন"
                          className="inline-flex items-center rounded-lg border border-gamcha/30 hover:bg-red-50 p-1 text-gamcha cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-cream-card border border-cream-border p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-gamcha shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-forest">
                  সব স্মৃতি স্থায়ীভাবে মুছে ফেলতে চান?
                </h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  এটি Geniffy-র <code>forgetSpace(&quot;{memory?.spaceName}&quot;)</code> কল করবে। আপনার এই খামারের সব ফসলের লক্ষণ, ঘূর্ণিঝড় রেকর্ড, ডায়েরি ও চ্যাট স্মৃতি স্থায়ীভাবে মুছে যাবে।
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-cream-border bg-white px-4 py-2 text-xs font-semibold text-ink cursor-pointer"
              >
                বাতিল করুন
              </button>
              <button
                onClick={() => void handleForgetMe()}
                disabled={forgetting}
                className="rounded-xl bg-gamcha hover:brightness-95 text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {forgetting ? "মুছে ফেলা হচ্ছে..." : "হ্যাঁ, সব মুছে ফেলুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
