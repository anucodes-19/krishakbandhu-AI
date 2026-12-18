"use client";

import React, { useState } from "react";
import { BookOpenText, PlusCircle, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MatiMascot } from "@/components/MatiMascot";
import { useFarm } from "@/components/FarmProvider";
import { getTodayIso } from "@/lib/dates";
import type { DiaryEntryType } from "@/lib/types";

const TYPE_LABELS: Record<DiaryEntryType, string> = {
  sowing: "রোপণ / বীজ",
  irrigation: "সেচ",
  fertilizer: "সার",
  spray: "স্প্রে",
  observation: "পর্যবেক্ষণ",
  damage: "ক্ষতি",
  recovery: "পুনরুদ্ধার",
  harvest: "ফসল কাটা",
};

export default function CropDiaryPage() {
  return (
    <AppShell>
      <CropDiaryContent />
    </AppShell>
  );
}

function CropDiaryContent() {
  const { memory, refreshMemory, configStatus } = useFarm();
  const entries = memory?.diaryEntries ?? [];

  const [filter, setFilter] = useState<string>("all");
  const [date, setDate] = useState(getTodayIso());
  const [type, setType] = useState<DiaryEntryType>("observation");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [inputUsed, setInputUsed] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const filtered =
    filter === "all" ? entries : entries.filter((e) => e.type === filter);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !details.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          type,
          title: title.trim(),
          details: details.trim(),
          inputUsed: inputUsed.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "ডায়েরি সংরক্ষণ করা যায়নি।" });
        return;
      }
      setTitle("");
      setDetails("");
      setInputUsed("");
      await refreshMemory();
      setMsg({ type: "ok", text: "ডায়েরির তথ্য Geniffy-তে সংরক্ষিত হয়েছে!" });
    } catch {
      setMsg({ type: "err", text: "নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sage-border bg-cream-card p-5 flex items-center gap-4">
        <MatiMascot mood="remember" size={68} />
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-forest flex items-center gap-2">
            <BookOpenText className="h-5 w-5 text-leaf" />
            ফসলের ডায়েরি (Crop Diary)
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
            তারিখসহ চাষের কাজ, সার ও স্প্রে (শুধু যখন সত্যিই দিয়েছেন), ক্ষতি এবং পুনরুদ্ধারের সম্পূর্ণ ইতিহাস।
          </p>
        </div>
      </div>

      {!configStatus?.geniffyConfigured && (
        <div className="rounded-xl border border-harvest/60 bg-harvest-soft px-4 py-3 text-xs text-ink">
          Geniffy API key অনুপস্থিত। স্থায়ীভাবে ডায়েরি রাখতে <code>.env.local</code>-এ <code>GENIFFY_API_KEY</code> যোগ করুন।
        </div>
      )}

      {msg && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2 ${
            msg.type === "ok"
              ? "bg-sage border border-leaf/40 text-forest"
              : "bg-red-50 border border-gamcha/40 text-gamcha"
          }`}
        >
          {msg.type === "ok" && <CheckCircle2 className="h-4 w-4 text-leaf" />}
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <form
          onSubmit={handleAdd}
          className="lg:col-span-2 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-3 h-fit"
        >
          <h2 className="text-base font-bold text-forest flex items-center gap-2">
            <PlusCircle className="h-4.5 w-4.5 text-leaf" />
            নতুন ডায়েরি এন্ট্রি লিখুন
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as DiaryEntryType)}
              className="rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
            >
              {Object.entries(TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="কাজের শিরোনাম (যেমন: হালকা সেচ / আল পরিষ্কার)"
            className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
          />
          <textarea
            required
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="বিস্তারিত তথ্য..."
            className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
          />
          <input
            value={inputUsed}
            onChange={(e) => setInputUsed(e.target.value)}
            placeholder="ব্যবহৃত সার/স্প্রে (শুধু সত্যিই দিয়ে থাকলে লিখুন)"
            className="w-full rounded-xl border border-cream-border bg-white px-3 py-2 text-xs focus:outline-none focus:border-leaf"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-forest hover:bg-leaf text-white py-2.5 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {saving ? "সংরক্ষণ হচ্ছে..." : "ডায়েরিতে সংরক্ষণ করুন"}
          </button>
        </form>

        <div className="lg:col-span-3 rounded-2xl border border-cream-border bg-cream-card p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-forest">
              তারিখ অনুযায়ী কার্যক্রম ({filtered.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {["all", "sowing", "irrigation", "fertilizer", "spray", "damage", "recovery"].map(
                (key) => (
                  <button
                    key={key}
                    onClick={() => setFilter(key)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer transition ${
                      filter === key
                        ? "bg-forest text-white"
                        : "bg-cream border border-cream-border text-ink-muted hover:text-forest"
                    }`}
                  >
                    {key === "all" ? "সব" : TYPE_LABELS[key as DiaryEntryType]}
                  </button>
                ),
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              এই বিভাগে কোনো ডায়েরি এন্ট্রি এখনও নেই।
            </p>
          ) : (
            <div className="border-l-2 border-sage-border pl-4 space-y-3">
              {filtered.map((entry) => (
                <article
                  key={entry.id}
                  className="relative rounded-xl border border-cream-border bg-white p-3.5 space-y-1"
                >
                  <span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full bg-leaf border-2 border-white" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-leaf">{entry.date}</span>
                      <span className="rounded-full bg-sage text-forest px-2 py-0.5 text-[10px] font-semibold">
                        {TYPE_LABELS[entry.type]}
                      </span>
                    </div>
                    {entry.source === "synthetic_demo" && (
                      <span className="rounded-full bg-harvest-soft text-harvest-dark px-2 py-0.5 text-[10px] font-semibold">
                        নমুনা রেকর্ড
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-forest">{entry.title}</h3>
                  <p className="text-xs text-ink">{entry.details}</p>
                  {entry.inputUsed && (
                    <p className="text-[11px] text-ink-muted">
                      <strong>ব্যবহৃত উপকরণ:</strong> {entry.inputUsed}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
