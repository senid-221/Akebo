import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RWANDA_DISTRICT_CENTERS } from "@/lib/rwanda-district-centers";

export const runtime = "nodejs";
export const revalidate = 900;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await params;
  const farm = await prisma.farm.findFirst({
    where: { id: farmId, ownerId: user.id },
    select: { id: true, name: true, district: true, sector: true },
  });
  if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
  if (!farm.district) return NextResponse.json({ error: "Add the farm district to view a district-centre forecast." }, { status: 422 });
  const center = RWANDA_DISTRICT_CENTERS.find(item => item.name.toLowerCase() === farm.district?.trim().toLowerCase());
  if (!center) return NextResponse.json({ error: "No forecast coordinates are configured for this district. Check the district name." }, { status: 422 });

  try {
    const key = process.env.OPEN_METEO_API_KEY?.trim();
    const host = key ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast";
    const query = new URLSearchParams({
      latitude: String(center.lat), longitude: String(center.lon),
      daily: "precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max",
      timezone: "Africa/Kigali", forecast_days: "7",
    });
    if (key) query.set("apikey", key);
    const response = await fetch(`${host}?${query.toString()}`, {
      headers: { Accept: "application/json" }, next: { revalidate: 900 }, signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return NextResponse.json({ error: "Weather provider is temporarily unavailable." }, { status: 502 });
    const payload = await response.json() as {
      daily?: { time?: string[]; precipitation_sum?: (number|null)[]; precipitation_probability_max?: (number|null)[]; temperature_2m_max?: (number|null)[]; temperature_2m_min?: (number|null)[]; wind_speed_10m_max?: (number|null)[] };
      daily_units?: Record<string,string>;
    };
    const daily = payload.daily;
    if (!daily?.time?.length) return NextResponse.json({ error: "Weather provider returned no daily forecast." }, { status: 502 });
    const days = daily.time.map((date,index) => ({
      date,
      rainfallMm: daily.precipitation_sum?.[index] ?? null,
      rainProbabilityPercent: daily.precipitation_probability_max?.[index] ?? null,
      temperatureMaxC: daily.temperature_2m_max?.[index] ?? null,
      temperatureMinC: daily.temperature_2m_min?.[index] ?? null,
      windMaxKmh: daily.wind_speed_10m_max?.[index] ?? null,
    }));
    return NextResponse.json({
      farm: { id: farm.id, name: farm.name, district: farm.district, sector: farm.sector },
      location: { latitude: center.lat, longitude: center.lon, label: `${farm.district} district centre` },
      provider: "Open-Meteo", providerUrl: "https://open-meteo.com/en/docs",
      generatedAt: new Date().toISOString(), timezone: "Africa/Kigali",
      units: { rainfall: "mm", temperature: "°C", wind: "km/h", probability: "%" }, days,
      limitation: "This is a district-centre forecast, not a farm-specific measurement. Local conditions can differ.",
    }, { headers: { "Cache-Control": "private, max-age=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ error: "Could not retrieve weather forecast. Please retry later." }, { status: 502 });
  }
}
