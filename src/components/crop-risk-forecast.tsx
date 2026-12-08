"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CloudRain, CloudSun, RefreshCw, ThermometerSun, Wind, Droplets, MapPin, Info } from "lucide-react";

type ForecastDay = {
  date: string;
  precipitationMm: number | null;
  precipitationProbabilityPercent: number | null;
  maximumTemperatureC: number | null;
  minimumTemperatureC: number | null;
  maximumWindKmh: number | null;
};
type WeatherSignal = { code: string; level: "WATCH" | "HIGH"; dates: string[]; detail: string };
type DistrictForecast = {
  name: string;
  province: string;
  forecast: ForecastDay[];
  assessment: {
    level: "LOW" | "WATCH" | "HIGH";
    summary: string;
    signals: WeatherSignal[];
    metrics: {
      maximumDailyRainMm: number;
      maximumRainProbabilityPercent: number;
      maximumTemperatureC: number | null;
      minimumTemperatureC: number | null;
      longestDrySpellDays: number;
    };
  };
};
type ForecastResponse = {
  provider: string;
  generatedAt: string;
  forecastDays: number;
  districtCount: number;
  districts: DistrictForecast[];
  myFarms: { id: string; name: string; district: string | null; sector: string | null; districtForecastAvailable: boolean;
    weatherAssessment: DistrictForecast["assessment"] | null;
    fields: { id: string; name: string; soilType: string | null; crops: { id: string; crop: string; variety: string | null;
      status: string; plantingDate: string | null; expectedHarvestDate: string | null; daysSincePlanting: number | null;
    }[] }[];
  }[];
  methodology: { title: string; thresholds: string[]; caveat: string };
};

function riskLabel(level: DistrictForecast["assessment"]["level"]) {
  if (level === "HIGH") return "Heavy rain";
  if (level === "WATCH") return "Monitor";
  return "No signal";
}

function WeatherRiskBadge({ level }: { level: DistrictForecast["assessment"]["level"] }) {
  return <span className={`crop-risk-badge ${level.toLowerCase()}`}>{riskLabel(level)}</span>;
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-RW", { weekday: "short", day: "numeric", month: "short" });
}

export function CropRiskForecast() {
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/crop-risk-forecast", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Weather forecast is unavailable.");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the weather forecast.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const selected = useMemo(
    () => data?.districts.find(district => district.name === selectedDistrict) ?? null,
    [data, selectedDistrict],
  );
  const orderedDistricts = useMemo(() => [...(data?.districts ?? [])].sort((a, b) => {
    const rank = { HIGH: 0, WATCH: 1, LOW: 2 };
    return rank[a.assessment.level] - rank[b.assessment.level] || a.name.localeCompare(b.name);
  }), [data]);

  return <section className="crop-risk-panel" id="crop-risk-forecast">
    <div className="crop-risk-head">
      <div><div className="eyebrow">WEATHER-AWARE FARM PLANNING</div><h2><CloudSun size={21}/> Crop Risk Forecasting</h2><p>Seven-day weather exposure indicators for Rwanda&apos;s 30 districts.</p></div>
      <button className="crop-risk-refresh" onClick={() => void load()} disabled={loading} aria-label="Refresh weather forecast"><RefreshCw size={15}/></button>
    </div>
    <div className="crop-risk-disclaimer"><Info size={16}/><span>This is a district-level weather outlook, not a crop disease prediction or a farm-specific forecast. Confirm field conditions with local observations and extension advice.</span></div>
    {loading ? <div className="crop-risk-empty">Loading seven-day district weather forecast…</div> : error ? <div className="crop-risk-error"><span>{error}</span><button onClick={() => void load()}>Try again</button></div> : data && <>
      <div className="crop-risk-stats">
        <div><span>Districts covered</span><strong>{data.districtCount}</strong></div>
        <div><span>Heavy-rain signals</span><strong>{data.districts.filter(d => d.assessment.level === "HIGH").length}</strong></div>
        <div><span>Need monitoring</span><strong>{data.districts.filter(d => d.assessment.level === "WATCH").length}</strong></div>
      </div>
      <div className="crop-risk-myfarms">
        <div className="crop-risk-list-head"><strong>Your farm weather context</strong><span>Matched to your saved farm and crop records</span></div>
        {!data.myFarms.length ? <p className="crop-risk-farm-empty">Add a farm, district, field and crop cycle to see weather context alongside your own records.</p> :
          data.myFarms.map(farm => <article className="crop-risk-farm" key={farm.id}>
            <div className="crop-risk-farm-head"><div><strong>{farm.name}</strong><small>{[farm.district, farm.sector].filter(Boolean).join(" · ") || "Location not recorded"}</small></div>
              {farm.weatherAssessment ? <WeatherRiskBadge level={farm.weatherAssessment.level}/> : <span className="crop-risk-muted">District not matched</span>}</div>
            {farm.fields.map(field => <div className="crop-risk-field" key={field.id}>
              <div><strong>{field.name}</strong><small>{field.soilType || "Soil type not recorded"}</small></div>
              {!field.crops.length ? <span className="crop-risk-muted">No active crop cycle recorded</span> : field.crops.map(crop => <div className="crop-risk-crop" key={crop.id}>
                <strong>{crop.crop}{crop.variety ? " · " + crop.variety : ""}</strong>
                <span>{crop.daysSincePlanting === null ? "Planting date not recorded" : crop.daysSincePlanting + " days since planting"}</span>
                <small>{crop.status.replaceAll("_", " ").toLowerCase()}{crop.expectedHarvestDate ? " · Expected harvest " + new Date(crop.expectedHarvestDate).toLocaleDateString() : ""}</small>
              </div>)}
            </div>)}
            {farm.weatherAssessment && <p className="crop-risk-farm-note">{farm.weatherAssessment.summary}. District-centre weather is a regional approximation, not a measurement from your field.</p>}
          </article>)}
      </div>
      <div className="crop-risk-district-list">
        <div className="crop-risk-list-head"><strong>District outlook</strong><span>Choose a district for daily details</span></div>
        {orderedDistricts.map(district => <button type="button" key={district.name} className={`crop-risk-district-row ${selectedDistrict === district.name ? "selected" : ""}`} onClick={() => setSelectedDistrict(district.name)}>
          <span className="crop-risk-district-name"><strong>{district.name}</strong><small>{district.province}</small></span>
          <span className="crop-risk-district-summary">{district.assessment.summary}</span>
          <WeatherRiskBadge level={district.assessment.level}/>
        </button>)}
      </div>
      {selected && <div className="crop-risk-detail">
        <div className="crop-risk-detail-head"><div><span className="eyebrow">7-DAY OUTLOOK</span><h3><MapPin size={15}/>{selected.name}</h3><p>{selected.province}</p></div><WeatherRiskBadge level={selected.assessment.level}/></div>
        <div className="crop-risk-metrics">
          <div><Droplets size={15}/><span>Max daily rain</span><strong>{selected.assessment.metrics.maximumDailyRainMm} mm</strong></div>
          <div><CloudRain size={15}/><span>Rain probability max</span><strong>{selected.assessment.metrics.maximumRainProbabilityPercent}%</strong></div>
          <div><ThermometerSun size={15}/><span>Temperature range</span><strong>{selected.assessment.metrics.minimumTemperatureC ?? "—"}°–{selected.assessment.metrics.maximumTemperatureC ?? "—"}°C</strong></div>
          <div><Wind size={15}/><span>Longest dry spell</span><strong>{selected.assessment.metrics.longestDrySpellDays} days</strong></div>
        </div>
        <div className="crop-risk-days">{selected.forecast.map(day => <div className="crop-risk-day" key={day.date}>
          <strong>{formatDate(day.date)}</strong><span><Droplets size={12}/>{day.precipitationMm === null ? "—" : `${day.precipitationMm} mm`}</span><span><CloudRain size={12}/>{day.precipitationProbabilityPercent === null ? "—" : `${day.precipitationProbabilityPercent}%`}</span><span><ThermometerSun size={12}/>{day.minimumTemperatureC ?? "—"}° / {day.maximumTemperatureC ?? "—"}°</span>
        </div>)}</div>
        <div className="crop-risk-signals"><strong>Weather signals and suggested checks</strong>{selected.assessment.signals.length ? selected.assessment.signals.map(signal => <div key={signal.code} className="crop-risk-signal"><WeatherRiskBadge level={signal.level}/><p>{signal.detail}</p><small>{signal.dates.join(", ")}</small></div>) : <p>No configured weather threshold was triggered for this district in the current seven-day forecast. This does not guarantee crop safety.</p>}</div>
      </div>}
      <div className="crop-risk-source"><span>Source: <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Open-Meteo Forecast API</a> · model grid nearest district centre</span><span>Updated {new Date(data.generatedAt).toLocaleString()}</span></div>
      <details className="crop-risk-method"><summary>How these weather signals are calculated</summary><ul>{data.methodology.thresholds.map(rule => <li key={rule}>{rule}</li>)}</ul><p>{data.methodology.caveat}</p></details>
    </>}
  </section>;
}
