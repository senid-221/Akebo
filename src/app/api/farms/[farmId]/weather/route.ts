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
    select: { id: true, name: true, district: true, sector: true, latitude: true, longitude: true },
  });
  if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });
  const paramsQuery = _request.nextUrl.searchParams;
  const latRaw = paramsQuery.get("latitude");
  const lonRaw = paramsQuery.get("longitude");
  const userLat = latRaw === null ? null : Number(latRaw);
  const userLon = lonRaw === null ? null : Number(lonRaw);
  const hasUserLocation = userLat !== null && userLon !== null && Number.isFinite(userLat) && Number.isFinite(userLon) && userLat >= -90 && userLat <= 90 && userLon >= -180 && userLon <= 180;
  if ((latRaw !== null || lonRaw !== null) && !hasUserLocation) return NextResponse.json({ error: "Invalid device coordinates." }, { status: 400 });
  const hasFarmLocation = typeof farm.latitude === "number" && typeof farm.longitude === "number" && Number.isFinite(farm.latitude) && Number.isFinite(farm.longitude) && farm.latitude >= -90 && farm.latitude <= 90 && farm.longitude >= -180 && farm.longitude <= 180;
  const farmCenter = farm.district ? RWANDA_DISTRICT_CENTERS.find(item => item.name.toLowerCase() === farm.district?.trim().toLowerCase()) : undefined;
  if (!hasUserLocation && !hasFarmLocation && !farmCenter) return NextResponse.json({ error: "Add a supported district or farm GPS coordinates, or allow device location for live weather." }, { status: 422 });
  const lat = hasUserLocation ? userLat! : hasFarmLocation ? farm.latitude! : farmCenter!.lat;
  const lon = hasUserLocation ? userLon! : hasFarmLocation ? farm.longitude! : farmCenter!.lon;
  const locationSource = hasUserLocation ? "DEVICE_GPS" : hasFarmLocation ? "FARM_GPS" : "DISTRICT_CENTRE";
  const nearest = RWANDA_DISTRICT_CENTERS.map(item => {
    const toRad = (v:number) => v * Math.PI / 180;
    const dLat = toRad(item.lat - lat), dLon = toRad(item.lon - lon);
    const h = Math.sin(dLat/2)**2 + Math.cos(toRad(lat))*Math.cos(toRad(item.lat))*Math.sin(dLon/2)**2;
    return { item, distanceKm: 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h))) };
  }).sort((x,y)=>x.distanceKm-y.distanceKm)[0];
  const estimatedDistrict = nearest?.item.name ?? null;
  const districtMatch = farm.district && estimatedDistrict ? farm.district.trim().toLowerCase() === estimatedDistrict.toLowerCase() : null;

  try {
    const key = process.env.OPEN_METEO_API_KEY?.trim();
    const host = key ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast";
    const query = new URLSearchParams({
      latitude: String(lat), longitude: String(lon),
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
      location: { latitude: lat, longitude: lon, label: hasUserLocation ? "Your device location" : hasFarmLocation ? `${farm.name} farm GPS` : `${farm.district} district centre`, source: locationSource, estimatedDistrict, districtMatch, nearestDistrictDistanceKm: nearest ? Math.round(nearest.distanceKm*10)/10 : null },
      provider: "Open-Meteo", providerUrl: "https://open-meteo.com/en/docs",
      generatedAt: payload.current.time, fetchedAt: new Date().toISOString(), timezone: "Africa/Kigali",
      current: payload.current, hourly, units: { rainfall: "mm", temperature: "°C", wind: "km/h", probability: "%" }, days,
      limitation: hasUserLocation ? "Weather uses your device GPS location. District is estimated from nearest district-centre coordinates; this is an approximate check, not an official boundary lookup. Soil readings require a soil test or connected sensor." : hasFarmLocation ? "Weather uses the GPS coordinates saved for this farm. District is estimated from nearest district-centre coordinates; this is approximate, not an official boundary lookup. Soil readings require a soil test or connected sensor." : "Weather uses the district centre because farm GPS is not saved. Save the farm coordinates or enable device location for a more precise forecast. Soil readings require a soil test or connected sensor.",
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ error: "Could not retrieve live weather. Check your connection and retry." }, { status: 502 });
  }
}
