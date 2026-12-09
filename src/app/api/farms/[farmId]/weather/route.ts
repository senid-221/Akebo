import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RWANDA_DISTRICT_CENTERS } from "@/lib/rwanda-district-centers";

export const runtime = "nodejs";
export const revalidate = 300;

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
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,weather_code,wind_speed_10m,wind_direction_10m",
      hourly: "temperature_2m,precipitation_probability,precipitation,weather_code",
      daily: "precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max",
      timezone: "Africa/Kigali", forecast_days: "7", forecast_hours: "24",
    });
    if (key) query.set("apikey", key);
    const response = await fetch(`${host}?${query.toString()}`, {
      headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return NextResponse.json({ error: "Live weather provider is temporarily unavailable." }, { status: 502 });
    const payload = await response.json() as {
      current?: { time?: string; temperature_2m?: number|null; relative_humidity_2m?: number|null; apparent_temperature?: number|null; precipitation?: number|null; rain?: number|null; showers?: number|null; weather_code?: number|null; wind_speed_10m?: number|null; wind_direction_10m?: number|null };
      hourly?: { time?: string[]; temperature_2m?: (number|null)[]; precipitation_probability?: (number|null)[]; precipitation?: (number|null)[]; weather_code?: (number|null)[] };
      daily?: { time?: string[]; precipitation_sum?: (number|null)[]; precipitation_probability_max?: (number|null)[]; temperature_2m_max?: (number|null)[]; temperature_2m_min?: (number|null)[]; wind_speed_10m_max?: (number|null)[] };
    };
    const daily = payload.daily;
    if (!daily?.time?.length || !payload.current?.time) return NextResponse.json({ error: "Weather provider returned incomplete live conditions." }, { status: 502 });
    const days = daily.time.map((date,index) => ({
      date,
      rainfallMm: daily.precipitation_sum?.[index] ?? null,
      rainProbabilityPercent: daily.precipitation_probability_max?.[index] ?? null,
      temperatureMaxC: daily.temperature_2m_max?.[index] ?? null,
      temperatureMinC: daily.temperature_2m_min?.[index] ?? null,
      windMaxKmh: daily.wind_speed_10m_max?.[index] ?? null,
    }));
    const hourly = (payload.hourly?.time ?? []).slice(0,24).map((time,index)=>({
      time,
      temperatureC: payload.hourly?.temperature_2m?.[index] ?? null,
      rainProbabilityPercent: payload.hourly?.precipitation_probability?.[index] ?? null,
      rainfallMm: payload.hourly?.precipitation?.[index] ?? null,
      weatherCode: payload.hourly?.weather_code?.[index] ?? null,
    }));
    return NextResponse.json({
      farm: { id: farm.id, name: farm.name, district: farm.district, sector: farm.sector },
      location: { latitude: center.lat, longitude: center.lon, label: `${farm.district} district centre` },
      provider: "Open-Meteo", providerUrl: "https://open-meteo.com/en/docs",
      generatedAt: payload.current.time, fetchedAt: new Date().toISOString(), timezone: "Africa/Kigali",
      current: payload.current, hourly, units: { rainfall: "mm", temperature: "°C", wind: "km/h", probability: "%" }, days,
      limitation: "Live conditions and forecast are from the district centre, not a sensor at the farm. Local field conditions may differ.",
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "Could not retrieve live weather. Check your connection and retry." }, { status: 502 });
  }
}
