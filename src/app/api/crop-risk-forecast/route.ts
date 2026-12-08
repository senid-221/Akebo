import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RWANDA_DISTRICT_CENTERS } from "@/lib/rwanda-district-centers";

export const runtime = "nodejs";
export const maxDuration = 30;

type DailyWeather = {
  time?: string[];
  precipitation_sum?: (number | null)[];
  precipitation_probability_max?: (number | null)[];
  temperature_2m_max?: (number | null)[];
  temperature_2m_min?: (number | null)[];
  wind_speed_10m_max?: (number | null)[];
};
type OpenMeteoLocation = {
  latitude?: number;
  longitude?: number;
  elevation?: number;
  timezone?: string;
  daily?: DailyWeather;
};

function longestDrySpellDates(dates: string[], rain: (number | null)[]) {
  let currentStart = -1;
  let bestStart = -1;
  let bestLength = 0;
  let currentLength = 0;
  rain.forEach((value, index) => {
    if (value !== null && value < 1) {
      if (currentLength === 0) currentStart = index;
      currentLength += 1;
      if (currentLength > bestLength) {
        bestLength = currentLength;
        bestStart = currentStart;
      }
    } else currentLength = 0;
  });
  return { length: bestLength, dates: bestLength ? dates.slice(bestStart, bestStart + bestLength) : [] };
}

function summarizeWeather(daily: DailyWeather) {
  const dates = daily.time ?? [];
  const rain = daily.precipitation_sum ?? [];
  const probability = daily.precipitation_probability_max ?? [];
  const maxTemp = daily.temperature_2m_max ?? [];
  const minTemp = daily.temperature_2m_min ?? [];
  const wind = daily.wind_speed_10m_max ?? [];
  const signals: { code: string; level: "WATCH" | "HIGH"; dates: string[]; detail: string }[] = [];

  const heavyRainDates = dates.filter((_, index) => (rain[index] ?? 0) >= 30);
  const wetDates = dates.filter((_, index) => (rain[index] ?? 0) >= 5);
  const drySpell = longestDrySpellDates(dates, rain);
  const dryRun = drySpell.length;
  const hotDates = dates.filter((_, index) => (maxTemp[index] ?? -Infinity) >= 32);
  const highWindDates = dates.filter((_, index) => (wind[index] ?? 0) >= 50);

  if (heavyRainDates.length) signals.push({
    code: "HEAVY_RAIN",
    level: "HIGH",
    dates: heavyRainDates,
    detail: "Forecast daily rainfall is at least 30 mm on one or more days. Check field drainage and avoid working on waterlogged or erosion-prone soil.",
  });
  if (wetDates.length >= 4) signals.push({
    code: "PROLONGED_WET_WEATHER",
    level: "WATCH",
    dates: wetDates,
    detail: "Four or more forecast days have at least 5 mm of rain. Prolonged leaf wetness may increase pressure from some crop diseases, but this is not a disease forecast.",
  });
  if (dryRun >= 3) signals.push({
    code: "SHORT_DRY_SPELL",
    level: "WATCH",
    dates: drySpell.dates,
    detail: "The forecast includes at least three consecutive days with less than 1 mm of precipitation per day. Check soil moisture before irrigation or other water decisions.",
  });
  if (hotDates.length) signals.push({
    code: "HIGH_TEMPERATURE",
    level: "WATCH",
    dates: hotDates,
    detail: "Maximum air temperature is forecast to reach 32°C or above. Crop response depends on crop stage, soil moisture and local conditions.",
  });
  if (highWindDates.length) signals.push({
    code: "STRONG_WIND",
    level: "WATCH",
    dates: highWindDates,
    detail: "Maximum wind speed is forecast to reach 50 km/h or above. Check exposed structures and tall or vulnerable crops.",
  });

  const maxRain = rain.reduce<number>((max, value) => Math.max(max, value ?? 0), 0);
  const maxProbability = probability.reduce<number>((max, value) => Math.max(max, value ?? 0), 0);
  const maxTemperature = maxTemp.reduce<number | null>((max, value) => value === null ? max : max === null ? value : Math.max(max, value), null);
  const minTemperature = minTemp.reduce<number | null>((min, value) => value === null ? min : min === null ? value : Math.min(min, value), null);
  const level = signals.some(signal => signal.level === "HIGH") ? "HIGH" : signals.length ? "WATCH" : "LOW";

  return {
    level,
    signals,
    summary: level === "HIGH" ? "Heavy-rain exposure signal" : level === "WATCH" ? "Weather conditions to monitor" : "No threshold-triggered weather signal",
    metrics: {
      maximumDailyRainMm: Math.round(maxRain * 10) / 10,
      maximumRainProbabilityPercent: maxProbability,
      maximumTemperatureC: maxTemperature === null ? null : Math.round(maxTemperature * 10) / 10,
      minimumTemperatureC: minTemperature === null ? null : Math.round(minTemperature * 10) / 10,
      longestDrySpellDays: dryRun,
    },
  };
}

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const requestedDistrict = request.nextUrl.searchParams.get("district")?.trim();
  const centers = requestedDistrict
    ? RWANDA_DISTRICT_CENTERS.filter(point => point.name.toLowerCase() === requestedDistrict.toLowerCase())
    : [...RWANDA_DISTRICT_CENTERS];

  if (requestedDistrict && centers.length === 0) {
    return NextResponse.json({ error: "Unknown Rwanda district." }, { status: 400 });
  }

  const latitude = centers.map(point => point.lat).join(",");
  const longitude = centers.map(point => point.lon).join(",");
  const providerApiKey = process.env.OPEN_METEO_API_KEY?.trim();
  const providerUrl = providerApiKey
    ? "https://customer-api.open-meteo.com/v1/forecast"
    : "https://api.open-meteo.com/v1/forecast";
  const params = new URLSearchParams({
    latitude,
    longitude,
    daily: "precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max",
    timezone: "Africa/Kigali",
    forecast_days: "7",
  });
  if (providerApiKey) params.set("apikey", providerApiKey);

  try {
    const response = await fetch(`${providerUrl}?${params.toString()}`, {
      next: { revalidate: 900 },
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      console.error("Open-Meteo forecast request failed", response.status);
      return NextResponse.json({ error: "Weather forecast is temporarily unavailable. Please retry later." }, { status: 503 });
    }

    const payload = await response.json() as OpenMeteoLocation | OpenMeteoLocation[];
    const locations = Array.isArray(payload) ? payload : [payload];
    if (locations.length !== centers.length || locations.some(location => !location.daily?.time?.length)) {
      return NextResponse.json({ error: "Weather provider returned incomplete district forecast data." }, { status: 502 });
    }

    const districts = centers.map((center, index) => {
      const location = locations[index];
      const daily = location.daily!;
      return {
        name: center.name,
        province: center.province,
        forecast: daily.time!.map((date, dayIndex) => ({
          date,
          precipitationMm: daily.precipitation_sum?.[dayIndex] ?? null,
          precipitationProbabilityPercent: daily.precipitation_probability_max?.[dayIndex] ?? null,
          maximumTemperatureC: daily.temperature_2m_max?.[dayIndex] ?? null,
          minimumTemperatureC: daily.temperature_2m_min?.[dayIndex] ?? null,
          maximumWindKmh: daily.wind_speed_10m_max?.[dayIndex] ?? null,
        })),
        assessment: summarizeWeather(daily),
        modelGrid: {
          latitude: location.latitude ?? center.lat,
          longitude: location.longitude ?? center.lon,
          elevationMeters: location.elevation ?? null,
          timezone: location.timezone ?? "Africa/Kigali",
        },
      };
    });

    const userFarms = await prisma.farm.findMany({
      where: { ownerId: user.id },
      select: {
        id: true, name: true, district: true, sector: true,
        fields: { select: { id: true, name: true, soilType: true, tasks: { orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }], take: 100, select: { id: true, title: true, description: true, dueDate: true, status: true } }, cropCycles: {
          where: { status: { notIn: ["HARVESTED", "CANCELLED"] } },
          select: { id: true, crop: true, variety: true, plantingDate: true, expectedHarvestDate: true, growthStage: true, status: true },
          orderBy: { createdAt: "desc" },
        } } },
      },
      orderBy: { createdAt: "desc" },
    });
    const farmOutlook = userFarms.map(farm => {
      const district = districts.find(item => item.name.toLowerCase() === (farm.district ?? "").toLowerCase()) ?? null;
      return {
        id: farm.id, name: farm.name, district: farm.district, sector: farm.sector,
        districtForecastAvailable: Boolean(district), weatherAssessment: district?.assessment ?? null,
        fields: farm.fields.map(field => ({
          id: field.id, name: field.name, soilType: field.soilType, tasks: field.tasks,
          crops: field.cropCycles.map(cycle => ({
            id: cycle.id, crop: cycle.crop, variety: cycle.variety, growthStage: cycle.growthStage, status: cycle.status,
            plantingDate: cycle.plantingDate, expectedHarvestDate: cycle.expectedHarvestDate,
            daysSincePlanting: cycle.plantingDate ? Math.max(0, Math.floor((Date.now() - cycle.plantingDate.getTime()) / 86400000)) : null,
          })),
        })),
      };
    });

    return NextResponse.json({
      provider: "Open-Meteo",
      sourceUrl: "https://open-meteo.com/en/docs",
      generatedAt: new Date().toISOString(),
      forecastDays: 7,
      districtCount: districts.length,
      districts,
      myFarms: farmOutlook,
      methodology: {
        title: "Weather exposure indicators, not crop disease probabilities",
        thresholds: [
          "High rain: at least 30 mm forecast in one day",
          "Prolonged wet weather: at least 4 days with 5 mm or more rain",
          "Short dry spell: at least 3 consecutive days with less than 1 mm rain per day",
          "High temperature: daily maximum of 32°C or above",
          "Strong wind: daily maximum wind speed of 50 km/h or above",
        ],
        caveat: "Thresholds are transparent general screening rules, not crop-specific damage thresholds. District-centre model grid cells do not represent every farm, elevation, soil, crop variety or field microclimate. Rainfall probability is shown separately from rainfall amount.",
      },
    }, {
      headers: { "Cache-Control": "private, max-age=0, must-revalidate" },
    });
  } catch (error) {
    console.error("Crop risk forecast failed", error);
    return NextResponse.json({ error: "Could not retrieve the district weather forecast." }, { status: 503 });
  }
}
