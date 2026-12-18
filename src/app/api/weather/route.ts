import { NextResponse } from "next/server";
import { fetchWeatherForDistrict } from "@/lib/weather";
import { getActiveSession } from "@/lib/auth";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const queryDistrict = searchParams.get("districtId");
  const session = await getActiveSession();
  const districtId = queryDistrict || session?.districtId || "south-24-parganas";

  try {
    const weather = await fetchWeatherForDistrict(districtId);
    return NextResponse.json({ weather });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Weather fetch failed";
    return NextResponse.json(
      { error: `Open-Meteo আবহাওয়া আনা যায়নি: ${message}` },
      { status: 502 },
    );
  }
}
