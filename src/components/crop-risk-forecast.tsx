"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CloudRain, CloudSun, RefreshCw, ThermometerSun, Wind, Droplets, MapPin, Info } from "lucide-react";
import { SeasonTemplateManager } from "@/components/season-template-manager";
import { SoilIntelligence } from "@/components/soil-intelligence";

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
type CropPlanDraft = { crop: string; variety: string; plantingDate: string; expectedHarvestDate: string };
type FarmCalendarEvent = { id: string; date: string; title: string; kind: "TASK" | "PLANTING" | "HARVEST"; farmName: string; fieldName: string };
type ForecastResponse = {
  provider: string;
  generatedAt: string;
  forecastDays: number;
  districtCount: number;
  districts: DistrictForecast[];
  myFarms: { id: string; name: string; district: string | null; sector: string | null; districtForecastAvailable: boolean;
    weatherAssessment: DistrictForecast["assessment"] | null;
    fields: { id: string; name: string; soilType: string | null; tasks: { id: string; title: string; description: string | null; dueDate: string | null; status: string }[]; crops: { id: string; crop: string; variety: string | null;
      status: string; growthStage: string | null; plantingDate: string | null; expectedHarvestDate: string | null; daysSincePlanting: number | null;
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
  const [stageDrafts, setStageDrafts] = useState<Record<string, string>>({});
  const [savingStage, setSavingStage] = useState<string | null>(null);
  const [stageMessage, setStageMessage] = useState("");
  const [taskDrafts, setTaskDrafts] = useState<Record<string, string>>({});
  const [taskDueDates, setTaskDueDates] = useState<Record<string, string>>({});
  const [taskSaving, setTaskSaving] = useState<string | null>(null);
  const [taskMessage, setTaskMessage] = useState("");
  const [cropPlanDrafts, setCropPlanDrafts] = useState<Record<string, CropPlanDraft>>({});
  const [cropPlanSaving, setCropPlanSaving] = useState<string | null>(null);
  const [cropPlanMessage, setCropPlanMessage] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => { const today = new Date(); return today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0"); });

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
  const calendarEvents = useMemo<FarmCalendarEvent[]>(() => (data?.myFarms ?? []).flatMap(farm => farm.fields.flatMap(field => [
    ...field.tasks.filter(task => task.dueDate).map(task => ({ id: "task-" + task.id, date: task.dueDate!.slice(0, 10), title: task.title, kind: "TASK" as const, farmName: farm.name, fieldName: field.name })),
    ...field.crops.flatMap(crop => [
      ...(crop.plantingDate ? [{ id: "plant-" + crop.id, date: crop.plantingDate.slice(0, 10), title: crop.crop + " planting", kind: "PLANTING" as const, farmName: farm.name, fieldName: field.name }] : []),
      ...(crop.expectedHarvestDate ? [{ id: "harvest-" + crop.id, date: crop.expectedHarvestDate.slice(0, 10), title: crop.crop + " expected harvest", kind: "HARVEST" as const, farmName: farm.name, fieldName: field.name }] : []),
    ]),
  ])), [data]);
  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const dayCount = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + dayCount) / 7) * 7;
    return Array.from({ length: cellCount }, (_, index) => {
      const day = index - firstWeekday + 1;
      return day > 0 && day <= dayCount ? new Date(year, month, day) : null;
    });
  }, [calendarMonth]);
  const selectedDayEvents = calendarEvents.filter(event => event.date === selectedCalendarDate);
  const calendarDateKey = (date: Date) => date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");

  const saveGrowthStage = useCallback(async (farmId: string, fieldId: string, cropCycleId: string) => {
    const growthStage = stageDrafts[cropCycleId];
    if (!growthStage) return;
    setSavingStage(cropCycleId);
    setStageMessage("");
    try {
      const response = await fetch(`/api/farms/${farmId}/fields/${fieldId}/crop-cycles`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cropCycleId, growthStage }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save crop stage.");
      setData(current => current ? { ...current, myFarms: current.myFarms.map(farm => ({ ...farm, fields: farm.fields.map(field => ({ ...field, crops: field.crops.map(crop => crop.id === cropCycleId ? { ...crop, growthStage } : crop) })) })) } : current);
      setStageMessage("Confirmed crop stage saved.");
    } catch (err) {
      setStageMessage(err instanceof Error ? err.message : "Could not save crop stage.");
    } finally { setSavingStage(null); }
  }, [stageDrafts]);

  const createCropPlan = useCallback(async (farmId: string, fieldId: string) => {
    const draft = cropPlanDrafts[fieldId];
    if (!draft || draft.crop.trim().length < 2) return;
    if (draft.plantingDate && draft.expectedHarvestDate && draft.expectedHarvestDate < draft.plantingDate) {
      setCropPlanMessage("Expected harvest date must be on or after the planting date.");
      return;
    }
    setCropPlanSaving(fieldId);
    setCropPlanMessage("");
    try {
      const response = await fetch(`/api/farms/${farmId}/fields/${fieldId}/crop-cycles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop: draft.crop.trim(),
          variety: draft.variety.trim() || null,
          plantingDate: draft.plantingDate ? new Date(draft.plantingDate + "T12:00:00.000Z").toISOString() : null,
          expectedHarvestDate: draft.expectedHarvestDate ? new Date(draft.expectedHarvestDate + "T12:00:00.000Z").toISOString() : null,
          status: "PLANNED",
          growthStage: "UNKNOWN",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save crop plan.");
      setCropPlanDrafts(current => ({ ...current, [fieldId]: { crop: "", variety: "", plantingDate: "", expectedHarvestDate: "" } }));
      setCropPlanMessage("Crop plan saved. Add field tasks for the activities you want to schedule.");
      await load();
    } catch (err) {
      setCropPlanMessage(err instanceof Error ? err.message : "Could not save crop plan.");
    } finally { setCropPlanSaving(null); }
  }, [cropPlanDrafts, load]);

  const createFarmTask = useCallback(async (farmId: string, fieldId: string) => {
    const title = (taskDrafts[fieldId] ?? "").trim();
    if (title.length < 3) return;
    const dueDate = taskDueDates[fieldId] ?? "";
    setTaskSaving(fieldId); setTaskMessage("");
    try {
      const response = await fetch(`/api/farms/${farmId}/fields/${fieldId}/tasks`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, dueDate: dueDate ? new Date(dueDate + "T12:00:00.000Z").toISOString() : null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create task.");
      setData(current => current ? { ...current, myFarms: current.myFarms.map(farm => ({ ...farm, fields: farm.fields.map(field => field.id === fieldId ? { ...field, tasks: [...field.tasks, result.task] } : field) })) } : current);
      setTaskDrafts(current => ({ ...current, [fieldId]: "" }));
      setTaskDueDates(current => ({ ...current, [fieldId]: "" }));
      setTaskMessage("Farm task saved.");
    } catch (err) { setTaskMessage(err instanceof Error ? err.message : "Could not save task."); }
    finally { setTaskSaving(null); }
  }, [taskDrafts, taskDueDates]);

  const updateFarmTask = useCallback(async (farmId: string, fieldId: string, taskId: string, status: string) => {
    setTaskSaving(taskId); setTaskMessage("");
    try {
      const response = await fetch(`/api/farms/${farmId}/fields/${fieldId}/tasks`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update task.");
      setData(current => current ? { ...current, myFarms: current.myFarms.map(farm => ({ ...farm, fields: farm.fields.map(field => field.id === fieldId ? { ...field, tasks: field.tasks.map(task => task.id === taskId ? { ...task, status } : task) } : field) })) } : current);
      setTaskMessage("Task status updated.");
    } catch (err) { setTaskMessage(err instanceof Error ? err.message : "Could not update task."); }
    finally { setTaskSaving(null); }
  }, []);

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
                <div className="crop-risk-stage-control">
                  <label htmlFor={`stage-${crop.id}`}>Confirm actual growth stage</label>
                  <select id={`stage-${crop.id}`} value={stageDrafts[crop.id] ?? crop.growthStage ?? ""} onChange={event => setStageDrafts(current => ({ ...current, [crop.id]: event.target.value }))}>
                    <option value="">Not confirmed</option><option value="SEEDLING">Seedling</option><option value="VEGETATIVE">Vegetative growth</option><option value="FLOWERING">Flowering</option><option value="FRUITING">Fruiting / grain filling</option><option value="MATURITY">Maturity</option><option value="UNKNOWN">Not sure</option>
                  </select>
                  <button type="button" disabled={!stageDrafts[crop.id] || stageDrafts[crop.id] === crop.growthStage || savingStage === crop.id} onClick={() => void saveGrowthStage(farm.id, field.id, crop.id)}>{savingStage === crop.id ? "Saving…" : "Save stage"}</button>
                </div>
                {crop.growthStage && <p className="crop-risk-stage-advice">{crop.growthStage === "SEEDLING" ? "Check establishment, gaps and early weed pressure; avoid disturbing young roots." : crop.growthStage === "VEGETATIVE" ? "Scout leaf colour and growth uniformity; check soil moisture and weed competition." : crop.growthStage === "FLOWERING" ? "Observe flowering and pollination conditions; avoid unnecessary crop disturbance and confirm water needs locally." : crop.growthStage === "FRUITING" ? "Inspect fruit or grain development and watch for lodging, pests and visible disease symptoms." : crop.growthStage === "MATURITY" ? "Check maturity signs and prepare clean, dry harvest and storage arrangements." : "Confirm the crop stage with an observation or local extension worker before stage-specific decisions."} These are general field checks, not crop-specific treatment instructions.</p>}
              </div>)}
              <div className="crop-risk-plan-form">
                <div><strong>Plan a crop cycle</strong><small>Record your intended crop and dates. AKEBO will not guess planting or harvest dates.</small></div>
                <label>Crop name<input value={cropPlanDrafts[field.id]?.crop ?? ""} onChange={event => setCropPlanDrafts(current => ({ ...current, [field.id]: { crop: event.target.value, variety: current[field.id]?.variety ?? "", plantingDate: current[field.id]?.plantingDate ?? "", expectedHarvestDate: current[field.id]?.expectedHarvestDate ?? "" } }))} placeholder="e.g. Maize" maxLength={100}/></label>
                <label>Variety (optional)<input value={cropPlanDrafts[field.id]?.variety ?? ""} onChange={event => setCropPlanDrafts(current => ({ ...current, [field.id]: { crop: current[field.id]?.crop ?? "", variety: event.target.value, plantingDate: current[field.id]?.plantingDate ?? "", expectedHarvestDate: current[field.id]?.expectedHarvestDate ?? "" } }))} placeholder="Seed variety" maxLength={100}/></label>
                <div className="crop-risk-plan-dates">
                  <label>Planting date<input type="date" value={cropPlanDrafts[field.id]?.plantingDate ?? ""} onChange={event => setCropPlanDrafts(current => ({ ...current, [field.id]: { crop: current[field.id]?.crop ?? "", variety: current[field.id]?.variety ?? "", plantingDate: event.target.value, expectedHarvestDate: current[field.id]?.expectedHarvestDate ?? "" } }))}/></label>
                  <label>Expected harvest<input type="date" value={cropPlanDrafts[field.id]?.expectedHarvestDate ?? ""} min={cropPlanDrafts[field.id]?.plantingDate || undefined} onChange={event => setCropPlanDrafts(current => ({ ...current, [field.id]: { crop: current[field.id]?.crop ?? "", variety: current[field.id]?.variety ?? "", plantingDate: current[field.id]?.plantingDate ?? "", expectedHarvestDate: event.target.value } }))}/></label>
                </div>
                <button type="button" disabled={(cropPlanDrafts[field.id]?.crop ?? "").trim().length < 2 || cropPlanSaving === field.id} onClick={() => void createCropPlan(farm.id, field.id)}>{cropPlanSaving === field.id ? "Saving plan…" : "Save crop plan"}</button>
              </div>
              <div className="crop-risk-task-list">
                <strong>Field tasks</strong>
                {!field.tasks.length && <small>No tasks recorded yet.</small>}
                {field.tasks.map(task => <div className="crop-risk-task" key={task.id}>
                  <div><span>{task.title}</span><small>{task.dueDate ? "Due " + new Date(task.dueDate).toLocaleDateString() : "No due date"} · {task.status.replaceAll("_", " ").toLowerCase()}</small></div>
                  {task.status !== "COMPLETED" && task.status !== "CANCELLED" && <button type="button" disabled={taskSaving === task.id} onClick={() => void updateFarmTask(farm.id, field.id, task.id, task.status === "PENDING" ? "IN_PROGRESS" : "COMPLETED")}>{task.status === "PENDING" ? "Start" : "Complete"}</button>}
                </div>)}
                <div className="crop-risk-task-add">
                  <input aria-label="New farm task" placeholder="Add a field task…" value={taskDrafts[field.id] ?? ""} onChange={event => setTaskDrafts(current => ({ ...current, [field.id]: event.target.value }))}/>
                  <input aria-label="Task due date" type="date" value={taskDueDates[field.id] ?? ""} onChange={event => setTaskDueDates(current => ({ ...current, [field.id]: event.target.value }))}/>
                  <button type="button" disabled={(taskDrafts[field.id] ?? "").trim().length < 3 || taskSaving === field.id} onClick={() => void createFarmTask(farm.id, field.id)}>{taskSaving === field.id ? "Saving…" : "Add task"}</button>
                </div>
              </div>
            </div>)}
            {stageMessage && <p className="crop-risk-stage-message" role="status">{stageMessage}</p>}
            {cropPlanMessage && <p className="crop-risk-stage-message" role="status">{cropPlanMessage}</p>}
            {taskMessage && <p className="crop-risk-stage-message" role="status">{taskMessage}</p>}
            {farm.weatherAssessment && <p className="crop-risk-farm-note">{farm.weatherAssessment.summary}. District-centre weather is a regional approximation, not a measurement from your field.</p>}
          </article>)}
      </div>
      <div className="crop-season-calendar">
        <div className="crop-season-calendar-head">
          <div><strong>Farm season calendar</strong><small>Saved planting dates, expected harvests and scheduled field tasks.</small></div>
          <div className="crop-season-calendar-nav">
            <button type="button" aria-label="Previous month" onClick={() => { const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1); setCalendarMonth(next); setSelectedCalendarDate(calendarDateKey(next)); }}>‹</button>
            <strong>{calendarMonth.toLocaleDateString("en-RW", { month: "long", year: "numeric" })}</strong>
            <button type="button" aria-label="Next month" onClick={() => { const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1); setCalendarMonth(next); setSelectedCalendarDate(calendarDateKey(next)); }}>›</button>
          </div>
        </div>
        <div className="crop-season-calendar-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <span className="crop-season-calendar-weekday" key={day}>{day}</span>)}
          {calendarCells.map((day, index) => {
            if (!day) return <span className="crop-season-calendar-blank" key={"blank-" + index}/>;
            const key = calendarDateKey(day);
            const count = calendarEvents.filter(event => event.date === key).length;
            return <button type="button" key={key} className={`crop-season-calendar-day ${selectedCalendarDate === key ? "selected" : ""}`} onClick={() => setSelectedCalendarDate(key)}>
              <span>{day.getDate()}</span>{count > 0 && <small>{count} event{count === 1 ? "" : "s"}</small>}
            </button>;
          })}
        </div>
        <div className="crop-season-calendar-legend"><span><i className="task"/>Tasks</span><span><i className="plant"/>Planting</span><span><i className="harvest"/>Harvest</span></div>
        <div className="crop-season-calendar-events">
          <strong>{new Date(selectedCalendarDate + "T12:00:00").toLocaleDateString("en-RW", { weekday: "long", day: "numeric", month: "long" })}</strong>
          {selectedDayEvents.length ? selectedDayEvents.map(event => <div className="crop-season-calendar-event" key={event.id}><i className={event.kind.toLowerCase()}/><div><span>{event.title}</span><small>{event.farmName} · {event.fieldName}</small></div></div>) : <small>No saved farm activities for this date.</small>}
        </div>
        <p>Calendar entries are based only on dates you have saved. Expected harvest dates are planning estimates entered by you, not AI predictions.</p>
      </div>
      <SoilIntelligence farms={data.myFarms.map(farm => ({ id: farm.id, name: farm.name, fields: farm.fields.map(field => ({ id: field.id, name: field.name })) }))} />
      <SeasonTemplateManager farms={data.myFarms.map(farm => ({ id: farm.id, name: farm.name, fields: farm.fields.map(field => ({ id: field.id, name: field.name })) }))} />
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
