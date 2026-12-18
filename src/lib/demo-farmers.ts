import type {
  CropSymptomRecord,
  CycloneDamageRecord,
  DiaryEntry,
  FarmerProfile,
} from "./types";

export interface DemoFarmerPreset {
  profile: FarmerProfile;
  taglineBn: string;
  syntheticSymptoms: CropSymptomRecord[];
  syntheticCyclones: CycloneDamageRecord[];
  syntheticDiary: DiaryEntry[];
}

// Synthetic test accounts only — NO real personal data.
export const DEMO_FARMER_PRESETS: DemoFarmerPreset[] = [
  {
    profile: {
      id: "rahim_kakdwip",
      name: "রহিম মণ্ডল",
      nameEn: "Rahim Mandal",
      districtId: "south-24-parganas",
      village: "সুর্যনগর (নমুনা গ্রাম), কাকদ্বীপ",
      plotName: "পূর্ব পাড়ার নিচু জমি",
      plotSizeBigha: 2.5,
      soilType: "এঁটেল দোআঁশ (Clay-loam)",
      crop: "আমন ধান",
      variety: "স্বর্ণ সাব-১",
      sowingDate: "2026-07-12",
      irrigationSource: "পুকুর ও বৃষ্টির জল",
      previousDamageSummary:
        "নমুনা তথ্য: ২০২৪-এ ঘূর্ণিঝড় রেমালের সময় নিচু জমিতে জল জমে ধানের গোড়া হেলে পড়েছিল।",
      isSyntheticDemo: true,
      updatedAt: "2026-12-18T10:00:00Z",
    },
    taglineBn: "উপকূলবর্তী নিচু জমি • নমুনা ঘূর্ণিঝড় ইতিহাসসহ",
    syntheticCyclones: [
      {
        id: "demo_cyc_remal_2024",
        date: "2024-05-26",
        eventName: "রেমাল (নমুনা ঐতিহাসিক রেকর্ড)",
        crop: "বোরো/আউশ ধান",
        plot: "পূর্ব পাড়ার নিচু জমি",
        damageSummary:
          "প্রবল দমকা হাওয়া ও ভারী বৃষ্টিতে পূর্ব দিকের আল ভেঙে জল জমে প্রায় ৩৫% ধান হেলে পড়েছিল।",
        damagePercent: 35,
        reportedWindKmh: 95,
        reportedRainMm: 165,
        recoveryNotes: "জল নিকাশের নালা কেটে ৪ দিনে জল কমানো হয়েছিল।",
        source: "synthetic_demo",
      },
      {
        id: "demo_cyc_amphan_2020",
        date: "2020-05-20",
        eventName: "আম্ফান (নমুনা ঐতিহাসিক রেকর্ড)",
        crop: "গ্রীষ্মকালীন ধান ও পাড়ের সবজি",
        plot: "পূর্ব পাড়ার নিচু জমি",
        damageSummary:
          "জোয়ারের নোনা জল ঢুকে পড়ায় জমির লবণাক্ততা বেড়েছিল এবং পাড়ের সবজি নষ্ট হয়েছিল।",
        damagePercent: 55,
        reportedWindKmh: 125,
        reportedRainMm: 190,
        recoveryNotes: "পরবর্তী মরসুমে জিপসাম প্রয়োগ ও বৃষ্টির জলে জমি ধুয়ে নেওয়া হয়েছিল।",
        source: "synthetic_demo",
      },
    ],
    syntheticSymptoms: [
      {
        id: "demo_sym_rahim_1",
        date: "2026-12-08",
        crop: "আমন ধান (স্বর্ণ সাব-১)",
        plot: "পূর্ব পাড়ার নিচু জমি",
        symptom:
          "জমির পশ্চিম কোণে কিছু পাতার ডগা হালকা হলদে হয়ে বাদামি দাগ দেখা দিয়েছে, সকালের দিকে পাতায় শিশির বেশি জমছে।",
        severity: "moderate",
        reportedTreatment: "",
        followUpDate: "2026-12-20",
        status: "open",
        adviceSummary:
          "এখনই কোনো রাসায়নিক স্প্রে না করে আক্রান্ত পাতা কাছ থেকে পর্যবেক্ষণ করুন, জল জমতে দেবেন না এবং প্রয়োজনে ব্লক কৃষি আধিকারিক/KVK-তে নমুনা দেখান।",
        source: "synthetic_demo",
      },
    ],
    syntheticDiary: [
      {
        id: "demo_diary_rahim_1",
        date: "2026-07-12",
        type: "sowing",
        title: "আমন ধান (স্বর্ণ সাব-১) রোপণ",
        details: "পূর্ব পাড়ার ২.৫ বিঘা নিচু জমিতে জলমগ্নতা-সহনশীল স্বর্ণ সাব-১ চারা রোপণ করা হয়।",
        source: "synthetic_demo",
      },
      {
        id: "demo_diary_rahim_2",
        date: "2026-09-18",
        type: "observation",
        title: "জল নিকাশের আল মেরামত",
        details: "বর্ষার অতিরিক্ত জল বের করার জন্য দক্ষিণ দিকের নালা পরিষ্কার করা হয়।",
        source: "synthetic_demo",
      },
      {
        id: "demo_diary_rahim_3",
        date: "2026-12-08",
        type: "damage",
        title: "পাতার ডগায় হলদে-বাদামি দাগ",
        details: "পশ্চিম কোণের গাছে হালকা বাদামি দাগ দেখা গেছে। কোনো স্প্রে করা হয়নি।",
        source: "synthetic_demo",
      },
    ],
  },
  {
    profile: {
      id: "mina_contai",
      name: "মিনা দাস",
      nameEn: "Mina Das",
      districtId: "purba-medinipur",
      village: "বালিয়াঘাটা (নমুনা গ্রাম), কাঁথি",
      plotName: "পুকুরপাড়ের দোআঁশ জমি",
      plotSizeBigha: 1.5,
      soilType: "বেলে দোআঁশ (Sandy-loam)",
      crop: "ধান ও শীতকালীন সবজি",
      variety: "ললাট ধান",
      sowingDate: "2026-08-05",
      irrigationSource: "শ্যালো টিউবওয়েল",
      previousDamageSummary:
        "নমুনা তথ্য: ২০২১-এ ঘূর্ণিঝড় ইয়াসের পর উপকূলীয় লবণাক্ততায় চারা ক্ষতিগ্রস্ত হয়েছিল।",
      isSyntheticDemo: true,
      updatedAt: "2026-12-18T10:00:00Z",
    },
    taglineBn: "বেলে দোআঁশ • লবণাক্ততা ও ঝড়ের নমুনা ইতিহাস",
    syntheticCyclones: [
      {
        id: "demo_cyc_yaas_2021",
        date: "2021-05-26",
        eventName: "ইয়াস (নমুনা ঐতিহাসিক রেকর্ড)",
        crop: "আউশ ধান ও শাকসবজি",
        plot: "পুকুরপাড়ের দোআঁশ জমি",
        damageSummary:
          "বেড়িবাঁধ উপচে নোনা জল ঢোকায় সবজির চারা নষ্ট হয়েছিল এবং প্রায় ৪০% ফসল ক্ষতিগ্রস্ত হয়েছিল।",
        damagePercent: 40,
        reportedWindKmh: 105,
        reportedRainMm: 140,
        recoveryNotes: "জমির আল উঁচু করা হয়েছে ও মিষ্টি জলের পুকুরের পাড় বাঁধানো হয়েছে।",
        source: "synthetic_demo",
      },
    ],
    syntheticSymptoms: [
      {
        id: "demo_sym_mina_1",
        date: "2026-12-10",
        crop: "ললাট ধান",
        plot: "পুকুরপাড়ের দোআঁশ জমি",
        symptom: "নিচের পাতা একটু ফ্যাকাশে হচ্ছে, জমিতে হালকা সাদাটে ভাব দেখা যাচ্ছে।",
        severity: "low",
        reportedTreatment: "কৃষক জানিয়েছেন শুধু পরিষ্কার জল দিয়ে একবার হালকা সেচ দেওয়া হয়েছে।",
        followUpDate: "2026-12-22",
        status: "open",
        adviceSummary:
          "লবণাক্ততা বা পুষ্টির ঘাটতি হতে পারে; মাটি পরীক্ষা করে স্থানীয় কৃষি দপ্তরের পরামর্শ নিন।",
        source: "synthetic_demo",
      },
    ],
    syntheticDiary: [
      {
        id: "demo_diary_mina_1",
        date: "2026-08-05",
        type: "sowing",
        title: "ললাট ধান রোপণ",
        details: "১.৫ বিঘা বেলে দোআঁশ জমিতে চারা রোপণ সম্পন্ন।",
        source: "synthetic_demo",
      },
      {
        id: "demo_diary_mina_2",
        date: "2026-12-10",
        type: "irrigation",
        title: "মিষ্টি জলের হালকা সেচ",
        details: "পাতার ফ্যাকাশে ভাব ও সাদাটে আস্তরণ দেখার পর পরিষ্কার জলে হালকা সেচ দেওয়া হয়।",
        inputUsed: "শুধুমাত্র পরিষ্কার পুকুরের জল (কোনো রাসায়নিক নয়)",
        source: "synthetic_demo",
      },
    ],
  },
  {
    profile: {
      id: "sukanta_memari",
      name: "সুকান্ত ঘোষ",
      nameEn: "Sukanta Ghosh",
      districtId: "purba-bardhaman",
      village: "রসুলপুর (নমুনা গ্রাম), মেমারি",
      plotName: "খালধারের সমতল জমি",
      plotSizeBigha: 3.0,
      soilType: "পলিমাটি (Alluvial)",
      crop: "বোরো ধান",
      variety: "মিনিকেট",
      sowingDate: "2026-11-25",
      irrigationSource: "খাল ও গভীর নলকূপ",
      previousDamageSummary:
        "নমুনা তথ্য: বড় কোনো ঘূর্ণিঝড় ক্ষতির রেকর্ড নেই, তবে মাঝেমধ্যে শীতের কুয়াশায় পাতায় আর্দ্রতা জমে।",
      isSyntheticDemo: true,
      updatedAt: "2026-12-18T10:00:00Z",
    },
    taglineBn: "সমতল পলিমাটি • কোনো বড় চক্রবাত ক্ষতি নেই (তুলনার জন্য)",
    syntheticCyclones: [],
    syntheticSymptoms: [],
    syntheticDiary: [
      {
        id: "demo_diary_sukanta_1",
        date: "2026-11-25",
        type: "sowing",
        title: "মিনিকেট বীজতলা ও প্রস্তুতি",
        details: "৩ বিঘা পলিমাটির জমিতে বোরো মিনিকেট ধানের প্রস্তুতি শুরু।",
        source: "synthetic_demo",
      },
    ],
  },
];

export function getDemoPresetById(id: string): DemoFarmerPreset | undefined {
  return DEMO_FARMER_PRESETS.find((p) => p.profile.id === id);
}
