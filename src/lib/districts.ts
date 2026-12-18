import type { WestBengalDistrict } from "./types";

export const WEST_BENGAL_DISTRICTS: WestBengalDistrict[] = [
  {
    id: "south-24-parganas",
    nameBn: "দক্ষিণ ২৪ পরগনা",
    nameEn: "South 24 Parganas",
    blockExampleBn: "কাকদ্বীপ",
    lat: 21.875,
    lon: 88.185,
    regionZone: "coastal",
  },
  {
    id: "purba-medinipur",
    nameBn: "পূর্ব মেদিনীপুর",
    nameEn: "Purba Medinipur",
    blockExampleBn: "কাঁথি",
    lat: 21.778,
    lon: 87.752,
    regionZone: "coastal",
  },
  {
    id: "north-24-parganas",
    nameBn: "উত্তর ২৪ পরগনা",
    nameEn: "North 24 Parganas",
    blockExampleBn: "বসিরহাট",
    lat: 22.657,
    lon: 88.867,
    regionZone: "delta",
  },
  {
    id: "purba-bardhaman",
    nameBn: "পূর্ব বর্ধমান",
    nameEn: "Purba Bardhaman",
    blockExampleBn: "মেমারি",
    lat: 23.175,
    lon: 88.117,
    regionZone: "alluvial",
  },
  {
    id: "hooghly",
    nameBn: "হুগলি",
    nameEn: "Hooghly",
    blockExampleBn: "তারকেশ্বর",
    lat: 22.888,
    lon: 88.015,
    regionZone: "alluvial",
  },
  {
    id: "nadia",
    nameBn: "নদিয়া",
    nameEn: "Nadia",
    blockExampleBn: "কৃষ্ণনগর",
    lat: 23.401,
    lon: 88.501,
    regionZone: "alluvial",
  },
  {
    id: "murshidabad",
    nameBn: "মুর্শিদাবাদ",
    nameEn: "Murshidabad",
    blockExampleBn: "বহরমপুর",
    lat: 24.102,
    lon: 88.251,
    regionZone: "alluvial",
  },
  {
    id: "bankura",
    nameBn: "বাঁকুড়া",
    nameEn: "Bankura",
    blockExampleBn: "বিষ্ণুপুর",
    lat: 23.073,
    lon: 87.319,
    regionZone: "red-laterite",
  },
  {
    id: "birbhum",
    nameBn: "বীরভূম",
    nameEn: "Birbhum",
    blockExampleBn: "বোলপুর",
    lat: 23.668,
    lon: 87.692,
    regionZone: "red-laterite",
  },
  {
    id: "jalpaiguri",
    nameBn: "জলপাইগুড়ি",
    nameEn: "Jalpaiguri",
    blockExampleBn: "ময়নাগুড়ি",
    lat: 26.566,
    lon: 88.82,
    regionZone: "terai",
  },
];

export function getDistrictById(id: string): WestBengalDistrict {
  return (
    WEST_BENGAL_DISTRICTS.find((d) => d.id === id) ?? WEST_BENGAL_DISTRICTS[0]
  );
}
