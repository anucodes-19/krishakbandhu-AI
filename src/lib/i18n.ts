export type UiLanguage = "bn" | "en";

export const UI_LANGUAGE_STORAGE_KEY = "kgh_ui_lang";

export function normalizeUiLanguage(raw: string | null | undefined): UiLanguage {
  return raw === "en" ? "en" : "bn";
}

export function getSpeechLocale(lang: UiLanguage): "bn-IN" | "en-IN" {
  return lang === "en" ? "en-IN" : "bn-IN";
}

export function mergeRecognizedTranscript(
  existing: string,
  spoken: string,
): string {
  const cleanSpoken = spoken.trim();
  if (!cleanSpoken) return existing;
  const cleanExisting = existing.trim();
  if (!cleanExisting) return cleanSpoken;
  return `${cleanExisting} ${cleanSpoken}`;
}

export type SpeechErrorCode =
  | "unsupported"
  | "not-allowed"
  | "service-not-allowed"
  | "audio-capture"
  | "no-speech"
  | "network"
  | "aborted"
  | string;

export function mapSpeechError(code: SpeechErrorCode, lang: UiLanguage): string {
  if (lang === "en") {
    switch (code) {
      case "unsupported":
        return "Voice input is not supported in this browser. You can keep typing your question.";
      case "not-allowed":
      case "service-not-allowed":
        return "Microphone permission was denied. Allow microphone access in browser settings or keep typing.";
      case "audio-capture":
        return "No working microphone was detected. You can keep typing your question.";
      case "no-speech":
        return "No speech was detected. Try speaking again or type your message.";
      case "network":
        return "Network issue during speech recognition. Please try again or type your message.";
      case "aborted":
        return "Voice input was stopped.";
      default:
        return "Could not capture voice input. Please try again or keep typing.";
    }
  }

  switch (code) {
    case "unsupported":
      return "এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়। আপনি লিখে প্রশ্ন করতে পারবেন।";
    case "not-allowed":
    case "service-not-allowed":
      return "মাইক্রোফোনের অনুমতি দেওয়া হয়নি। ব্রাউজার সেটিংস থেকে অনুমতি দিন অথবা লিখে প্রশ্ন করুন।";
    case "audio-capture":
      return "কোনো মাইক্রোফোন পাওয়া যায়নি। আপনি লিখে প্রশ্ন করতে পারবেন।";
    case "no-speech":
      return "কোনো কথা শোনা যায়নি। আবার বলুন অথবা লিখে পাঠান।";
    case "network":
      return "নেটওয়ার্ক সমস্যার কারণে কথা চেনা যায়নি। আবার চেষ্টা করুন অথবা লিখে পাঠান।";
    case "aborted":
      return "ভয়েস ইনপুট থামানো হয়েছে।";
    default:
      return "কথা নেওয়া যায়নি। আবার চেষ্টা করুন অথবা লিখে প্রশ্ন করুন।";
  }
}

export const UI_COPY = {
  bn: {
    tagline: "মাটির বন্ধু, কৃষকের সাথী।",
    langToggleAria: "ভাষা পরিবর্তন করুন",
    switchFarmer: "কৃষক বদলান",
    selectFarmer: "কৃষক নির্বাচন করুন",
    farmerShort: "কৃষক",
    signOutTitle: "লগ আউট",
    openMenuAria: "মেনু খুলুন",
    mainMenuAria: "প্রধান মেনু",
    noSessionBanner:
      "তথ্য সংরক্ষণ ও ব্যক্তিগত Geniffy স্মৃতি ব্যবহার করতে প্রথমে একজন কৃষক নির্বাচন করুন।",
    activeSpaceLabel: "সক্রিয় Geniffy Space",
    savedMemoriesLabel: "সংরক্ষিত স্মৃতি",
    demoFooterNote: "সব ডেমো রেকর্ড স্পষ্টভাবে নমুনা (Synthetic) হিসেবে চিহ্নিত।",
    setupStatusTitle: "সেটআপ স্ট্যাটাস (সততা নোট):",
    weatherActiveNote: "Open-Meteo লাইভ আবহাওয়া: সক্রিয় (কোনো key লাগে না)",
    loadingDashboard: "মাটি আপনার খামারের তথ্য ও লাইভ আবহাওয়া আনছে...",
    syntheticDemoBadge: "নমুনা প্রোফাইল (Synthetic Demo)",
    greetingPrefix: "নমস্কার",
    askMatiBtn: "মাটিকে জিজ্ঞেস করুন",
    cycloneShieldBtn: "চক্রবাত কবচ দেখুন",
    refreshBtn: "রিফ্রেশ",
    demoSeedTitle: "এই নমুনা কৃষকের Geniffy স্মৃতি এখনও খালি",
    demoSeedDesc:
      "চাইলে এক ক্লিকে কৃত্রিম (Synthetic) ঐতিহাসিক ঘূর্ণিঝড়, ফসলের ডায়েরি ও লক্ষণের রেকর্ড লোড করে পুরো save → return → retrieve প্রবাহ পরীক্ষা করুন।",
    demoSeedBtn: "নমুনা ইতিহাস লোড করুন",
    currentWeatherTitle: "বর্তমান আবহাওয়া",
    weatherSubtitle: "উৎস: Open-Meteo লাইভ যাচাইকৃত পূর্বাভাস (API key লাগে না)",
    liveDataBadge: "লাইভ ডেটা",
    temperature: "তাপমাত্রা",
    humidity: "আর্দ্রতা",
    humiditySub: "বাতাসে জলীয় বাষ্প",
    windGust: "বাতাস / ঝাপটা",
    gustPrefix: "দমকা",
    currentRain: "বর্তমান বৃষ্টি",
    next3DaysRainPrefix: "আগামী ৩ দিনে",
    unitKmh: "কিমি/ঘ",
    unitMm: "মিমি",
    forecast7Title: "আগামী ৭ দিনের তাপমাত্রা, বৃষ্টি ও দমকা হাওয়া",
    weatherUnavailable:
      "এই মুহূর্তে Open-Meteo আবহাওয়া আনা যাচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করে রিফ্রেশ করুন।",
    todayActionTitle: "আজকের প্রধান করণীয়",
    dateLabel: "তারিখ",
    detailsLink: "বিস্তারিত",
    cropOverviewTitle: "ফসলের সংক্ষিপ্ত চিত্র",
    editLink: "সম্পাদনা",
    plotLabel: "জমি",
    cropVarietyLabel: "ফসল ও জাত",
    soilTypeLabel: "মাটির ধরন",
    sowingDateLabel: "রোপণের তারিখ",
    bighaUnit: "বিঘা",
    daysUnit: "দিন",
    noCropProfile:
      "এখনও জমির তথ্য যোগ করা হয়নি। “আমার খামার” থেকে যুক্ত করুন।",
    cycloneCardTitle: "চক্রবাত সুরক্ষা কবচ",
    cycloneCardSub: "Cyclone Memory Shield",
    awaitingWeather: "লাইভ আবহাওয়া যাচাইয়ের অপেক্ষায়...",
    historicalRecordsLabel: "সংরক্ষিত ঐতিহাসিক রেকর্ড:",
    countSuffix: "টি",
    includesSyntheticBadge: "নমুনা ইতিহাসসহ",
    cycloneCardLink: "প্রস্তুতি তালিকা ও তুলনা দেখুন",
    doctorCardTitle: "ফসল স্মৃতি চিকিৎসক",
    doctorCardSub: "Crop Memory Doctor",
    openCasesLabel: "চলমান পর্যবেক্ষণ",
    nextCheckLabel: "পরবর্তী খোঁজ",
    noOpenCases:
      "এখন কোনো খোলা লক্ষণ নেই। পাতায় দাগ বা সমস্যা দেখলে এখানে নথিভুক্ত করুন।",
    reportOutcomeLink: "অবস্থা ভালো হয়েছে না খারাপ জানান",
    logSymptomLink: "নতুন লক্ষণ নথিভুক্ত করুন",
    matiVisionCta: "মাটি ভিশন — ছবি দিয়ে পরীক্ষা করুন",
    memoryCardTitle: "স্মৃতি কেন্দ্র (Geniffy)",
    memoryCardSub: "মাটি আপনার সম্পর্কে কী মনে রেখেছে",
    geniffyConnectionLabel: "Geniffy সংযোগ",
    statusConnected: "সক্রিয়",
    statusError: "সংযোগ ত্রুটি",
    statusMissingKey: "Key অনুপস্থিত",
    statusChecking: "যাচাই হচ্ছে...",
    diaryEntriesLabel: "ডায়েরি এন্ট্রি",
    memoryCardLink: "স্মৃতি দেখুন বা মুছুন (Forget Me)",
    welcomeBadge: "Studio1 Buildathon 2026 • PS-04",
    welcomeHeading: "নমস্কার! আমি মাটি।",
    welcomeDesc:
      "আমি আপনার জমির ফসল, আগের ঘূর্ণিঝড়ের ক্ষতি এবং পাতার সমস্যার ইতিহাস মনে রাখি, আর লাইভ Open-Meteo আবহাওয়ার সঙ্গে মিলিয়ে সহজ পরামর্শ দিই। শুরু করতে একটি নমুনা কৃষক বেছে নিন অথবা নিজের নতুন প্রোফাইল তৈরি করুন।",
    demoProfileBadge: "নমুনা প্রোফাইল",
    createNewProfileLink: "অথবা সম্পূর্ণ নতুন খালি কৃষক প্রোফাইল তৈরি করুন →",
    howToTitle: "কিভাবে কৃষকবন্ধু AI ব্যবহার করবেন",
    howToSubtitle: "নতুন কৃষক হলে এই ৪টি সহজ ধাপ অনুসরণ করুন।",
    howToSteps: [
      {
        href: "/my-farm",
        step: "১",
        title: "আমার খামার সাজান",
        desc: "নাম, জেলা, জমির নাম ও ফসলের তথ্য লিখে সংরক্ষণ করুন।",
        cta: "আমার খামারে যান",
      },
      {
        href: "/ask-mati",
        step: "২",
        title: "মাটির পরামর্শ নিন",
        desc: "লিখে বা মাইক্রোফোনে বলে ফসল ও আবহাওয়া নিয়ে প্রশ্ন করুন।",
        cta: "মাটিকে জিজ্ঞেস করুন",
      },
      {
        href: "/mati-vision",
        step: "৩",
        title: "ছবি দিয়ে ফসল পরীক্ষা করুন",
        desc: "মাটি ভিশনে পাতা বা গাছের পরিষ্কার ছবি তুলে পর্যবেক্ষণ দেখুন।",
        cta: "মাটি ভিশন খুলুন",
      },
      {
        href: "/memory-centre",
        step: "৪",
        title: "সংরক্ষিত ইতিহাস দেখুন",
        desc: "আগের লক্ষণ, ডায়েরি, ঘূর্ণিঝড় রেকর্ড ও স্মৃতি যাচাই বা মুছুন।",
        cta: "স্মৃতি কেন্দ্র দেখুন",
      },
    ],
    askMatiTitle: "মাটিকে জিজ্ঞেস করুন (Ask Mati)",
    askMatiSubtitle:
      "প্রতিটি উত্তরের আগে Geniffy briefing() কল করে আপনার পুরনো স্মৃতি ও লাইভ Open-Meteo আবহাওয়া মিলিয়ে পরামর্শ দেয়।",
    newSessionBtn: "নতুন সেশন শুরু করুন",
    newSessionTitle: "চ্যাট মুছে নতুন সেশন শুরু করুন — Geniffy স্মৃতি অক্ষুণ্ণ থাকবে!",
    askMatiInputPlaceholder:
      "বাংলায় বা ইংরেজিতে প্রশ্ন লিখুন বা মাইক্রোফোনে বলুন...",
    sendBtn: "পাঠান",
    micStartLabel: "কথা বলে লিখুন",
    micStopLabel: "শোনা থামান",
    micListening: "শুনছি... এখন বাংলায় কথা বলুন। (কোনো অডিও সংরক্ষণ হয় না)",
    micStopped: "ভয়েস ইনপুট থামানো হয়েছে — লেখাটি দেখে তারপর পাঠান।",
    micPrivacyNote: "শুধু লেখা বক্সে বসানো হয়, অডিও রেকর্ড সেভ করা হয় না।",
    micInterimPrefix: "শোনা যাচ্ছে:",
    askMatiHistoryToggle: "মাটিকে দেওয়া খামারের ইতিহাস",
    askMatiHistoryDisclaimer:
      "নিচের তথ্যগুলো উত্তরের আগে মাটিকে দেওয়া হয়েছিল; এর সবকটি উত্তরে প্রভাব ফেলেছে এমন দাবি করা হয় না।",
    askMatiHistoryFarmer: "কৃষক",
    askMatiHistoryPlot: "জমি",
    askMatiHistoryUnavailable: "উপলব্ধ নয়",
    askMatiHistoryErrorTitle: "খামারের ইতিহাস আনতে সমস্যা হয়েছে",
    askMatiHistoryNotConfigured:
      "Geniffy API key কনফিগার করা না থাকায় সংরক্ষিত ইতিহাস আনা যায়নি।",
    askMatiHistoryBriefingFailed:
      "Geniffy ব্রিফিং এই মুহূর্তে লোড করা যায়নি (সংযোগ/সার্ভার ত্রুটি) — এটি খালি মেমোরি স্পেস নয়।",
    askMatiHistoryListFailed:
      "Geniffy মেমোরি তালিকা যাচাই করা যায়নি (সংযোগ/সার্ভার ত্রুটি)।",
    askMatiHistoryEmpty:
      "এই কৃষকের জন্য কোনো প্রাসঙ্গিক খামারের রেকর্ড পাওয়া যায়নি।",
    askMatiHistorySymptomsTitle: "চলমান ফসলের লক্ষণ রেকর্ড",
    askMatiHistoryCyclonesTitle: "ঘূর্ণিঝড়/ঝড়ের ক্ষতির রেকর্ড",
    askMatiHistoryBriefingTitle: "Geniffy briefing() সারাংশ",
    askMatiHistoryDateLabel: "তারিখ",
    askMatiHistorySourceLabel: "উৎস",
    askMatiHistorySourceFarmer: "কৃষকের প্রদত্ত তথ্য",
    askMatiHistorySourceSynthetic: "নমুনা ডেটা (Synthetic Demo)",
    askMatiHistorySourceAi: "এআই পরামর্শ (AI Advisory)",
    askMatiHistorySourceWeather: "লাইভ আবহাওয়া",
    askMatiHistoryTreatmentLabel: "নথিভুক্ত চিকিৎসা",
    askMatiHistoryNoneReported: "কিছু নথিভুক্ত নয়",
  },
  en: {
    tagline: "Friend of the soil, companion of the farmer.",
    langToggleAria: "Switch language",
    switchFarmer: "Switch Farmer",
    selectFarmer: "Select Farmer",
    farmerShort: "Farmer",
    signOutTitle: "Sign out",
    openMenuAria: "Open menu",
    mainMenuAria: "Main menu",
    noSessionBanner:
      "Select a farmer profile first to save farm records and use personal Geniffy memory.",
    activeSpaceLabel: "Active Geniffy Space",
    savedMemoriesLabel: "Saved memories",
    demoFooterNote: "All demo records are clearly tagged as Synthetic Demo.",
    setupStatusTitle: "Setup status (honesty note):",
    weatherActiveNote: "Open-Meteo live weather: active (no key required)",
    loadingDashboard: "Mati is loading your farm details and live weather...",
    syntheticDemoBadge: "Synthetic Demo Profile",
    greetingPrefix: "Hello",
    askMatiBtn: "Ask Mati",
    cycloneShieldBtn: "Cyclone Shield",
    refreshBtn: "Refresh",
    demoSeedTitle: "This demo farmer's Geniffy memory is still empty",
    demoSeedDesc:
      "Load synthetic historical cyclone, crop diary, and symptom records in one click to test the full save → return → retrieve flow.",
    demoSeedBtn: "Load Sample History",
    currentWeatherTitle: "Current Weather",
    weatherSubtitle: "Source: Open-Meteo live verified forecast (no API key needed)",
    liveDataBadge: "Live Data",
    temperature: "Temperature",
    humidity: "Humidity",
    humiditySub: "Air moisture",
    windGust: "Wind / Gusts",
    gustPrefix: "Gust",
    currentRain: "Current Rain",
    next3DaysRainPrefix: "Next 3 days",
    unitKmh: "km/h",
    unitMm: "mm",
    forecast7Title: "Next 7 Days: Temperature, Rain & Wind Gusts",
    weatherUnavailable:
      "Open-Meteo weather is unavailable right now. Check your connection and refresh.",
    todayActionTitle: "Today's Top Action",
    dateLabel: "Date",
    detailsLink: "Details",
    cropOverviewTitle: "Crop Overview",
    editLink: "Edit",
    plotLabel: "Plot",
    cropVarietyLabel: "Crop & Variety",
    soilTypeLabel: "Soil Type",
    sowingDateLabel: "Sowing Date",
    bighaUnit: "bigha",
    daysUnit: "days",
    noCropProfile: "No plot details saved yet. Add them from My Farm.",
    cycloneCardTitle: "Cyclone Memory Shield",
    cycloneCardSub: "Historical vs. Live Weather",
    awaitingWeather: "Waiting for live weather check...",
    historicalRecordsLabel: "Saved historical records:",
    countSuffix: "",
    includesSyntheticBadge: "Includes sample history",
    cycloneCardLink: "View checklist & comparison",
    doctorCardTitle: "Crop Memory Doctor",
    doctorCardSub: "Symptoms & Follow-ups",
    openCasesLabel: "Open cases",
    nextCheckLabel: "Next check",
    noOpenCases:
      "No open symptom cases right now. Log leaf spots or issues here to track them.",
    reportOutcomeLink: "Report improved or worsened",
    logSymptomLink: "Log a new symptom",
    matiVisionCta: "Mati Vision — Examine a crop photo",
    memoryCardTitle: "Memory Centre (Geniffy)",
    memoryCardSub: "What Mati remembers about your farm",
    geniffyConnectionLabel: "Geniffy connection",
    statusConnected: "Connected",
    statusError: "Connection error",
    statusMissingKey: "Key missing",
    statusChecking: "Checking...",
    diaryEntriesLabel: "Diary entries",
    memoryCardLink: "View or forget memories",
    welcomeBadge: "Studio1 Buildathon 2026 • PS-04",
    welcomeHeading: "Hello! I am Mati.",
    welcomeDesc:
      "I remember your crop, past cyclone damage, and symptom history, and combine it with live Open-Meteo weather to give practical guidance. Choose a demo farmer or create a new profile to begin.",
    demoProfileBadge: "Demo Profile",
    createNewProfileLink: "Or create a brand-new empty farmer profile →",
    howToTitle: "How to use KrishakBandhu AI",
    howToSubtitle: "Follow these 4 simple steps to get started.",
    howToSteps: [
      {
        href: "/my-farm",
        step: "1",
        title: "Set up My Farm",
        desc: "Save your name, district, plot name, and active crop details.",
        cta: "Open My Farm",
      },
      {
        href: "/ask-mati",
        step: "2",
        title: "Ask Mati for advice",
        desc: "Type or use the microphone to ask about your crop and weather.",
        cta: "Open Ask Mati",
      },
      {
        href: "/mati-vision",
        step: "3",
        title: "Examine a crop photo",
        desc: "Upload a clear leaf or plant photo in Mati Vision for observations.",
        cta: "Open Mati Vision",
      },
      {
        href: "/memory-centre",
        step: "4",
        title: "View saved farm history",
        desc: "Review, correct, or forget saved symptoms, diary, and storm records.",
        cta: "Open Memory Centre",
      },
    ],
    askMatiTitle: "Ask Mati",
    askMatiSubtitle:
      "Calls Geniffy briefing() before every answer and combines your farm memory with live Open-Meteo weather.",
    newSessionBtn: "Start New Session",
    newSessionTitle: "Clear visible chat only — Geniffy memory stays intact!",
    askMatiInputPlaceholder:
      "Type your question in English or Bengali, or tap the microphone...",
    sendBtn: "Send",
    micStartLabel: "Speak your question",
    micStopLabel: "Stop listening",
    micListening: "Listening... speak now in English. (No audio is saved)",
    micStopped: "Voice input stopped — review or edit your text before sending.",
    micPrivacyNote: "Speech is placed in the text box only; audio is not saved.",
    micInterimPrefix: "Hearing:",
    askMatiHistoryToggle: "Farm history provided to Mati",
    askMatiHistoryDisclaimer:
      "These records were provided to Mati before answering; this does not claim every record influenced the answer.",
    askMatiHistoryFarmer: "Farmer",
    askMatiHistoryPlot: "Plot",
    askMatiHistoryUnavailable: "Not available",
    askMatiHistoryErrorTitle: "Could not retrieve some or all farm history",
    askMatiHistoryNotConfigured:
      "Geniffy API key is not configured, so saved farm history could not be retrieved.",
    askMatiHistoryBriefingFailed:
      "Geniffy briefing could not be loaded right now (connection/server error) — this is not an empty memory space.",
    askMatiHistoryListFailed:
      "Geniffy memory list could not be checked right now (connection/server error).",
    askMatiHistoryEmpty:
      "No relevant farm records were found for this farmer.",
    askMatiHistorySymptomsTitle: "Open crop symptom records",
    askMatiHistoryCyclonesTitle: "Cyclone / storm damage records",
    askMatiHistoryBriefingTitle: "Geniffy briefing() summary",
    askMatiHistoryDateLabel: "Date",
    askMatiHistorySourceLabel: "Source",
    askMatiHistorySourceFarmer: "Farmer reported",
    askMatiHistorySourceSynthetic: "Synthetic Demo",
    askMatiHistorySourceAi: "AI Advisory",
    askMatiHistorySourceWeather: "Live weather",
    askMatiHistoryTreatmentLabel: "Reported treatment",
    askMatiHistoryNoneReported: "None reported",
  },
};
