"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Sprout,
  MessageCircle,
  Stethoscope,
  ShieldAlert,
  BookOpenText,
  BrainCircuit,
  Menu,
  X,
  UserCheck,
  Database,
  LogOut,
  Plus,
  Camera,
} from "lucide-react";
import { MatiMascot } from "./MatiMascot";
import { useFarm } from "./FarmProvider";
import { useLanguage } from "./LanguageProvider";
import { DEMO_FARMER_PRESETS } from "@/lib/demo-farmers";
import { WEST_BENGAL_DISTRICTS, getDistrictById } from "@/lib/districts";

const NAV_ITEMS = [
  { href: "/", labelBn: "ড্যাশবোর্ড", labelEn: "Dashboard", icon: LayoutDashboard },
  { href: "/my-farm", labelBn: "আমার খামার", labelEn: "My Farm", icon: Sprout },
  { href: "/ask-mati", labelBn: "মাটিকে জিজ্ঞেস", labelEn: "Ask Mati", icon: MessageCircle },
  { href: "/mati-vision", labelBn: "মাটি ভিশন", labelEn: "Mati Vision", icon: Camera },
  { href: "/crop-doctor", labelBn: "ফসল চিকিৎসক", labelEn: "Crop Doctor", icon: Stethoscope },
  { href: "/cyclone-shield", labelBn: "চক্রবাত কবচ", labelEn: "Cyclone Shield", icon: ShieldAlert },
  { href: "/crop-diary", labelBn: "ফসলের ডায়েরি", labelEn: "Crop Diary", icon: BookOpenText },
  { href: "/memory-centre", labelBn: "স্মৃতি কেন্দ্র", labelEn: "Memory Centre", icon: BrainCircuit },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { lang, setLang, copy } = useLanguage();
  const {
    session,
    registeredFarmers,
    registryError,
    memory,
    configStatus,
    loginDemoFarmer,
    loginExistingFarmer,
    createCustomFarmer,
    logout,
    seedSyntheticDemo,
    loading,
  } = useFarm();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newVillage, setNewVillage] = useState("");
  const [newDistrict, setNewDistrict] = useState("south-24-parganas");
  const [newCrop, setNewCrop] = useState("আমন ধান");
  const [newPlot, setNewPlot] = useState("বাড়ির পাশের জমি");
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setModalError(null);
    try {
      const result = await createCustomFarmer({
        name: newName.trim(),
        village: newVillage.trim() || "নতুন গ্রাম",
        districtId: newDistrict,
        crop: newCrop.trim() || "আমন ধান",
        plotName: newPlot.trim() || "প্রধান জমি",
      });
      if (!result.ok) {
        setModalError(result.error ?? "নতুন কৃষক প্রোফাইল তৈরি করা যায়নি।");
        return;
      }
      setNewName("");
      setNewVillage("");
      setModalError(null);
      setSwitcherOpen(false);
    } finally {
      setCreating(false);
    }
  };

  const activeDistrict = session ? getDistrictById(session.districtId) : null;

  return (
    <div className="min-h-screen w-full">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-forest text-cream border-r border-forest-deep z-30">
        <div className="p-5 border-b border-white/10 space-y-3">
          <Link href="/" className="flex items-center gap-3 group">
            <MatiMascot mood="happy" size={46} showBackdrop={true} />
            <div>
              <p className="text-base font-bold tracking-tight leading-tight text-white">
                KrishakBandhu <span className="text-harvest">AI</span>
              </p>
              <p className="text-[11px] text-cream/80 mt-0.5">
                {copy.tagline}
              </p>
            </div>
          </Link>
          <LanguageToggle lang={lang} setLang={setLang} ariaLabel={copy.langToggleAria} />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label={copy.mainMenuAria}>
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            const primaryLabel = lang === "en" ? item.labelEn : item.labelBn;
            const secondaryLabel = lang === "en" ? item.labelBn : item.labelEn;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-harvest text-forest-deep shadow-sm"
                    : "text-cream/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <div className="leading-tight">
                  <div>{primaryLabel}</div>
                  <div
                    className={`text-[10px] ${
                      active ? "text-forest-deep/75" : "text-cream/55"
                    }`}
                  >
                    {secondaryLabel}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Active Farmer Card */}
        <div className="p-3.5 border-t border-white/10 bg-forest-deep/40">
          {session ? (
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <div className="h-9 w-9 rounded-full bg-leaf-soft/50 border border-harvest/40 flex items-center justify-center shrink-0">
                  <UserCheck className="h-4 w-4 text-harvest" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {session.farmerName}
                  </p>
                  <p className="text-[11px] text-cream/75 truncate">
                    {lang === "en" ? activeDistrict?.nameEn : activeDistrict?.nameBn}
                  </p>
                  <p className="text-[10px] text-harvest/90 truncate">
                    Space: {session.farmerId}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSwitcherOpen(true)}
                  className="flex-1 text-xs font-medium py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  {copy.switchFarmer}
                </button>
                <button
                  onClick={logout}
                  title={copy.signOutTitle}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-gamcha/80 text-cream transition cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setSwitcherOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-harvest text-forest-deep text-sm font-semibold hover:brightness-95 transition cursor-pointer"
            >
              {copy.selectFarmer}
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-forest text-cream px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <MatiMascot mood="happy" size={36} />
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight text-white truncate">
              KrishakBandhu <span className="text-harvest">AI</span>
            </p>
            <p className="text-[10px] text-cream/80 truncate">{copy.tagline}</p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <LanguageToggle lang={lang} setLang={setLang} ariaLabel={copy.langToggleAria} compact />
          <button
            onClick={() => setSwitcherOpen(true)}
            className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-white/15 text-white max-w-[96px] truncate cursor-pointer"
          >
            {session ? session.farmerName : copy.farmerShort}
          </button>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={copy.openMenuAria}
            className="p-2 rounded-lg bg-white/10 text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[85vw] h-full bg-forest text-cream p-4 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <MatiMascot mood="welcome" size={40} />
                <span className="font-bold text-white">KrishakBandhu AI</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-cream/80">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-3 space-y-1 flex-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                const primaryLabel = lang === "en" ? item.labelEn : item.labelBn;
                const secondaryLabel = lang === "en" ? item.labelBn : item.labelEn;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? "bg-harvest text-forest-deep" : "text-cream/90 hover:bg-white/10"
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    <span>{primaryLabel}</span>
                    <span className="text-[11px] opacity-70 ml-auto">{secondaryLabel}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="w-full min-h-screen lg:pl-64 flex flex-col min-w-0">
        {/* Compact Status Banner when API keys or SESSION_SECRET aren't configured */}
        {configStatus &&
          (!configStatus.geniffyConfigured ||
            !configStatus.geminiConfigured ||
            configStatus.sessionSecretConfigured === false) && (
            <div className="bg-harvest-soft border-b border-harvest/50 px-4 py-2.5 text-xs text-ink">
              <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold text-harvest-dark">
                  {copy.setupStatusTitle}
                </span>
                {configStatus.sessionSecretConfigured === false && (
                  <span className="text-gamcha font-medium">
                    • <strong>SESSION_SECRET ত্রুটি:</strong>{" "}
                    {configStatus.sessionSecretError ??
                      "সার্ভার SESSION_SECRET অনুপস্থিত বা অনিরাপদ (কমপক্ষে ৩২ অক্ষর প্রয়োজন)।"}
                  </span>
                )}
                {!configStatus.geniffyConfigured && (
                  <span>
                    • <strong>Geniffy API key</strong> অনুপস্থিত (<code>.env.local</code>-এ <code>GENIFFY_API_KEY</code> যোগ করুন — স্থায়ী স্মৃতি সংরক্ষণের জন্য প্রয়োজন)
                  </span>
                )}
                {!configStatus.geminiConfigured && (
                  <span>
                    • <strong>Gemini API key</strong> অনুপস্থিত (<code>.env.local</code>-এ <code>GEMINI_API_KEY</code> যোগ করুন — বাংলা এআই উত্তরের জন্য প্রয়োজন)
                  </span>
                )}
                <span className="text-leaf font-medium">
                  • {copy.weatherActiveNote}
                </span>
              </div>
            </div>
          )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8">
          {!session && !loading && pathname === "/" ? (
            <WelcomeFarmerGate onOpenSwitcher={() => setSwitcherOpen(true)} />
          ) : (
            <>
              {!session && !loading && (
                <div className="mb-4 rounded-2xl border border-harvest/60 bg-harvest-soft/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <p className="text-xs sm:text-sm text-ink">
                    {copy.noSessionBanner}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen(true)}
                    className="self-start sm:self-auto shrink-0 rounded-xl bg-forest hover:bg-leaf text-white px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                  >
                    {copy.selectFarmer}
                  </button>
                </div>
              )}
              {children}
            </>
          )}
        </main>

        {/* Helpful small footer note showing active Geniffy memory count */}
        {session && memory?.connectionStatus === "connected" && (
          <footer className="hidden lg:block w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-5 text-[11px] text-ink-muted">
            <p className="break-words">
              {copy.activeSpaceLabel}: <code>{memory.spaceName}</code> • {copy.savedMemoriesLabel}:{" "}
              {memory.listUnavailable ? "—" : memory.totalMemories} • {copy.demoFooterNote}
            </p>
          </footer>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-cream-card/95 backdrop-blur border-t border-cream-border px-2 py-1.5 flex justify-around">
        {[NAV_ITEMS[0], NAV_ITEMS[2], NAV_ITEMS[4], NAV_ITEMS[5], NAV_ITEMS[7]].map(
          (item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            const shortLabel =
              lang === "en"
                ? item.labelEn.split(" ")[0]
                : item.labelBn.split(" ")[0];
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
                  active ? "text-forest bg-sage" : "text-ink-muted"
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{shortLabel}</span>
              </Link>
            );
          },
        )}
      </nav>

      {/* Farmer Switcher / Create Modal */}
      {switcherOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setSwitcherOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-cream-card rounded-2xl border border-cream-border shadow-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <MatiMascot mood="welcome" size={50} />
                <div>
                  <h2 className="text-lg font-bold text-forest">
                    কৃষক প্রোফাইল ও আলাদা মেমোরি স্পেস
                  </h2>
                  <p className="text-xs text-ink-muted">
                    প্রতিটি কৃষকের জন্য Geniffy-তে আলাদা স্মৃতি সংরক্ষিত থাকে। সব নমুনা প্রোফাইল কৃত্রিম (synthetic)।
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSwitcherOpen(false)}
                className="p-1.5 rounded-lg hover:bg-sage text-ink-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 rounded-xl border border-gamcha/40 bg-red-50 px-3.5 py-2.5 text-xs text-gamcha font-medium">
                {modalError}
              </div>
            )}

            <div className="space-y-2.5 mb-5">
              <p className="text-xs font-semibold text-forest uppercase tracking-wide">
                নমুনা কৃষক (Synthetic Demo Accounts)
              </p>
              {DEMO_FARMER_PRESETS.map((preset) => {
                const dist = getDistrictById(preset.profile.districtId);
                const isActive = session?.farmerId === preset.profile.id;
                return (
                  <div
                    key={preset.profile.id}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isActive ? "border-leaf bg-sage/60" : "border-cream-border bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-ink text-sm">
                          {preset.profile.name}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-harvest-soft text-harvest-dark font-medium">
                          নমুনা
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {dist.nameBn} • {preset.profile.crop} ({preset.profile.variety})
                      </p>
                      <p className="text-[11px] text-leaf mt-0.5">{preset.taglineBn}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          setModalError(null);
                          const res = await loginDemoFarmer(preset.profile.id);
                          if (!res.ok) {
                            setModalError(res.error ?? "প্রবেশ করা যায়নি।");
                            return;
                          }
                          setSwitcherOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-forest text-white text-xs font-semibold hover:bg-leaf transition cursor-pointer"
                      >
                        {isActive ? "সক্রিয়" : "প্রবেশ করুন"}
                      </button>
                    </div>
                  </div>
                );
              })}

              {session?.isSyntheticDemo && configStatus?.geniffyConfigured && (
                <button
                  onClick={async () => {
                    await seedSyntheticDemo();
                    setSwitcherOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-leaf bg-sage/40 text-xs font-semibold text-forest hover:bg-sage transition cursor-pointer"
                >
                  <Database className="h-3.5 w-3.5" />
                  সক্রিয় নমুনা কৃষকের Geniffy স্মৃতিতে নমুনা ইতিহাস লোড করুন
                </button>
              )}
            </div>

            {(registeredFarmers.length > 0 || registryError) && (
              <div className="space-y-2.5 mb-5 border-t border-cream-border pt-4">
                <p className="text-xs font-semibold text-forest uppercase tracking-wide">
                  আগে তৈরি করা কৃষক (সংরক্ষিত)
                </p>
                {registryError && (
                  <p className="rounded-xl border border-gamcha/30 bg-red-50 px-3 py-2 text-[11px] text-gamcha">
                    সংরক্ষিত কৃষকের তালিকা Geniffy থেকে আনা যায়নি: {registryError}
                  </p>
                )}
                {registeredFarmers.map((farmer) => {
                  const dist = getDistrictById(farmer.districtId);
                  const isActive = session?.farmerId === farmer.farmerId;
                  return (
                    <div
                      key={farmer.farmerId}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isActive ? "border-leaf bg-sage/60" : "border-cream-border bg-white"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-ink text-sm break-words">
                          {farmer.name}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {dist.nameBn} • {farmer.crop}
                        </p>
                        <p className="text-[10px] text-ink-muted mt-0.5 break-all">
                          ID: <code>{farmer.farmerId}</code>
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          setModalError(null);
                          const res = await loginExistingFarmer(farmer.farmerId);
                          if (!res.ok) {
                            setModalError(res.error ?? "এই কৃষক প্রোফাইলে প্রবেশ করা যায়নি।");
                            return;
                          }
                          setSwitcherOpen(false);
                        }}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-forest text-white text-xs font-semibold hover:bg-leaf transition cursor-pointer"
                      >
                        {isActive ? "সক্রিয়" : "প্রবেশ করুন"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="border-t border-cream-border pt-4">
              <p className="text-xs font-semibold text-forest mb-3 flex items-center gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                নতুন কৃষক তৈরি করুন (সম্পূর্ণ খালি Geniffy স্পেস)
              </p>
              <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="কৃষকের নাম (যেমন: অনিতা রায়)"
                  className="rounded-xl border border-cream-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-leaf"
                />
                <select
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  className="rounded-xl border border-cream-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-leaf"
                >
                  {WEST_BENGAL_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameBn} ({d.blockExampleBn})
                    </option>
                  ))}
                </select>
                <input
                  value={newVillage}
                  onChange={(e) => setNewVillage(e.target.value)}
                  placeholder="গ্রাম (ঐচ্ছিক)"
                  className="rounded-xl border border-cream-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-leaf"
                />
                <input
                  value={newCrop}
                  onChange={(e) => setNewCrop(e.target.value)}
                  placeholder="প্রধান ফসল (যেমন: আমন ধান)"
                  className="rounded-xl border border-cream-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-leaf"
                />
                <input
                  value={newPlot}
                  onChange={(e) => setNewPlot(e.target.value)}
                  placeholder="জমির নাম (একটি জমি)"
                  className="rounded-xl border border-cream-border bg-white px-3 py-2 text-sm focus:outline-none focus:border-leaf sm:col-span-2"
                />
                <button
                  type="submit"
                  disabled={creating}
                  className="sm:col-span-2 py-2.5 rounded-xl bg-leaf text-white text-sm font-semibold hover:bg-forest transition disabled:opacity-60 cursor-pointer"
                >
                  {creating ? "তৈরি হচ্ছে..." : "নতুন স্পেস তৈরি করে শুরু করুন"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LanguageToggle({
  lang,
  setLang,
  ariaLabel,
  compact = false,
}: {
  lang: "bn" | "en";
  setLang: (next: "bn" | "en") => void;
  ariaLabel: string;
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center rounded-lg border border-white/20 bg-forest-deep/60 p-0.5 ${
        compact ? "text-[10px]" : "w-full text-[11px]"
      }`}
    >
      <button
        type="button"
        onClick={() => setLang("bn")}
        aria-pressed={lang === "bn"}
        className={`${compact ? "px-1.5 py-1" : "flex-1 py-1"} rounded-md font-semibold transition cursor-pointer ${
          lang === "bn"
            ? "bg-harvest text-forest-deep"
            : "text-cream/85 hover:text-white"
        }`}
      >
        বাংলা
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`${compact ? "px-1.5 py-1" : "flex-1 py-1"} rounded-md font-semibold transition cursor-pointer ${
          lang === "en"
            ? "bg-harvest text-forest-deep"
            : "text-cream/85 hover:text-white"
        }`}
      >
        EN
      </button>
    </div>
  );
}

function WelcomeFarmerGate({ onOpenSwitcher }: { onOpenSwitcher: () => void }) {
  const { loginDemoFarmer, errorBanner } = useFarm();
  const { lang, copy } = useLanguage();
  const [gateError, setGateError] = useState<string | null>(null);

  const handleDemoClick = async (farmerId: string) => {
    setGateError(null);
    const res = await loginDemoFarmer(farmerId);
    if (!res.ok) {
      setGateError(res.error ?? "প্রবেশ করা যায়নি।");
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-10">
      <div className="rounded-3xl border border-sage-border bg-cream-card p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <MatiMascot mood="welcome" size={120} />
          <div className="text-center sm:text-left">
            <span className="inline-block rounded-full bg-harvest-soft text-harvest-dark text-xs font-semibold px-3 py-1 mb-2">
              {copy.welcomeBadge}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-forest">
              {copy.welcomeHeading}
            </h1>
            <p className="text-sm font-medium text-leaf mt-1">
              {copy.tagline} — KrishakBandhu AI (কৃষকবন্ধু AI)
            </p>
            <p className="text-sm text-ink-muted mt-3 leading-relaxed">
              {copy.welcomeDesc}
            </p>
          </div>
        </div>

        {(gateError || errorBanner) && (
          <div className="mt-5 rounded-xl border border-gamcha/40 bg-red-50 px-4 py-2.5 text-xs text-gamcha font-medium">
            {gateError ?? errorBanner}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-7">
          {DEMO_FARMER_PRESETS.map((preset) => {
            const dist = getDistrictById(preset.profile.districtId);
            return (
              <button
                key={preset.profile.id}
                onClick={() => void handleDemoClick(preset.profile.id)}
                className="text-left rounded-2xl border border-cream-border bg-white hover:border-leaf hover:bg-sage/40 p-4 transition shadow-xs cursor-pointer"
              >
                <span className="text-[10px] font-semibold text-harvest-dark bg-harvest-soft px-2 py-0.5 rounded-full">
                  {copy.demoProfileBadge}
                </span>
                <p className="font-bold text-forest mt-2">{preset.profile.name}</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {lang === "en" ? dist.nameEn : dist.nameBn} • {preset.profile.crop}
                </p>
                <p className="text-[11px] text-leaf mt-2 leading-snug">
                  {preset.taglineBn}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex justify-center sm:justify-end">
          <button
            onClick={onOpenSwitcher}
            className="text-sm font-semibold text-forest underline underline-offset-4 hover:text-leaf cursor-pointer"
          >
            {copy.createNewProfileLink}
          </button>
        </div>
      </div>
    </div>
  );
}
