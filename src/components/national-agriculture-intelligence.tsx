"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, AlertTriangle, RefreshCw, MapPinned, Activity } from "lucide-react";

type Group = { name: string; count: number };
type DistrictPoint = {
  name: string; province: string; lat: number; lon: number;
  verifiedReports: number | null;
  dataBand: "NO_VERIFIED_REPORTS" | "SUPPRESSED" | "DISPLAYABLE";
};
type MonthlyPoint = { month: string; count: number | null };
type Intelligence = {
  periodDays: number;
  generatedAt: string;
  totalReports: number | null;
  verifiedReports: number | null;
  activeAlerts: number | null;
  privacyThreshold: number;
  districts: Group[];
  crops: Group[];
  suspectedIssues: Group[];
  districtMap: DistrictPoint[];
  verifiedMonthlyTrend: MonthlyPoint[];
  severities: { LOW: number | null; MODERATE: number | null; HIGH: number | null };
  statuses: { OPEN: number | null; MONITORING: number | null; RESOLVED: number | null };
  notice: string;
};

function RankedList({ title, items }: { title: string; items: Group[] }) {
  const max = Math.max(1, ...items.map(item => item.count));
  return <section className="national-intel-list">
    <h3>{title}</h3>
    {items.length === 0 ? <p className="national-intel-muted">Not enough reports to display yet.</p> :
      items.slice(0, 8).map(item => <div className="national-intel-row" key={item.name}>
        <span>{item.name}</span><div className="national-intel-track"><i style={{ width: `${Math.max(5, item.count / max * 100)}%` }}/></div><strong>{item.count}</strong>
      </div>)}
  </section>;
}

function RwandaDistrictPlot({ points }: { points: DistrictPoint[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const selectedPoint = points.find(point => point.name === selected) ?? null;
  const project = (lon: number, lat: number) => ({
    x: 38 + ((lon - 29.05) / (30.75 - 29.05)) * 524,
    y: 30 + ((-1.22 - lat) / (-1.22 - -2.76)) * 440,
  });
  return <section className="national-intel-map-panel">
    <div className="national-intel-subhead"><div><h3><MapPinned size={16}/> Rwanda district monitoring map</h3><p>District-centre locations · verified reports only</p></div><span>30 districts</span></div>
    <div className="national-intel-map-wrap">
      <svg viewBox="0 0 600 510" role="img" aria-label="Geographic plot of all 30 Rwanda district centres. Select a marker to view verified crop-health report counts.">
        <defs><pattern id="rw-grid" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M 44 0 L 0 0 0 44" fill="none" stroke="#e8eee7" strokeWidth="1"/></pattern></defs>
        <rect x="0" y="0" width="600" height="510" rx="12" fill="url(#rw-grid)"/>
        <path d="M 38 30 H 562 V 470 H 38 Z" fill="none" stroke="#dfe8df" strokeDasharray="4 6"/>
        <text x="300" y="495" textAnchor="middle" fill="#91a095" fontSize="10">Longitude / latitude position · district centre, not farm location</text>
        {points.map(point => {
          const {x,y}=project(point.lon,point.lat);
          const active = selected === point.name;
          const hasCount = point.dataBand === "DISPLAYABLE";
          return <g key={point.name} role="button" tabIndex={0} aria-label={`${point.name}: ${hasCount ? point.verifiedReports + " verified reports" : point.dataBand === "SUPPRESSED" ? "fewer than 3 verified reports; count hidden" : "no verified reports in this period"}`} onClick={() => setSelected(active ? null : point.name)} onKeyDown={event => { if(event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(active ? null : point.name); } }} style={{cursor:"pointer"}}>
            <circle cx={x} cy={y} r={active ? 12 : hasCount ? 9 : 6} fill={hasCount ? "#b66a36" : point.dataBand === "SUPPRESSED" ? "#d5a65b" : "#8da596"} stroke={active ? "#173c31" : "#fff"} strokeWidth={active ? 3 : 2}/>
            {hasCount && <text x={x} y={y+3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">{point.verifiedReports}</text>}
            <title>{point.name}</title>
          </g>;
        })}
      </svg>
      <div className="national-intel-map-legend"><span><i className="displayable"/> ≥3 verified reports</span><span><i className="suppressed"/> 1–2 (hidden)</span><span><i className="none"/> None in period</span></div>
    </div>
    <div className="national-intel-map-detail">
      {selectedPoint ? <><strong>{selectedPoint.name} · {selectedPoint.province}</strong><span>{selectedPoint.dataBand === "DISPLAYABLE" ? `${selectedPoint.verifiedReports} verified reports` : selectedPoint.dataBand === "SUPPRESSED" ? "Fewer than 3 verified reports; count hidden for privacy." : "No verified reports recorded in the selected period."}</span></> : <span>Select a district marker to inspect its privacy-safe summary.</span>}
    </div>
  </section>;
}

function VerifiedTrend({ items }: { items: MonthlyPoint[] }) {
  const max = Math.max(3, ...items.map(item => item.count ?? 0));
  return <section className="national-intel-trend">
    <div className="national-intel-subhead"><div><h3><Activity size={16}/> Verified crop-health trend</h3><p>Monthly observations reviewed by authorized officials · last 12 months</p></div></div>
    <div className="national-intel-bars">{items.map(item => {
      const height = item.count === null ? 3 : Math.max(5, item.count / max * 100);
      const label = new Date(`${item.month}-01T00:00:00Z`).toLocaleDateString("en",{month:"short",year:"2-digit",timeZone:"UTC"});
      return <div className="national-intel-bar-col" key={item.month}><div className="national-intel-bar-value">{item.count ?? "—"}</div><div className={`national-intel-bar ${item.count === null ? "hidden" : ""}`} style={{height:`${height}%`}}/><small>{label}</small></div>;
    })}</div>
    <p className="national-intel-muted">A dash means fewer than 3 reports for that month; the count is hidden.</p>
  </section>;
}

export function NationalAgricultureIntelligence() {
  const [data, setData] = useState<Intelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/agriculture-intelligence", { cache: "no-store" });
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        setData(null); setError(""); return;
      }
      if (!response.ok) throw new Error(result.error || "Could not load national intelligence.");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load national intelligence.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (!loading && !data && !error) return null;

  return <section className="national-intel" id="national-agriculture-intelligence">
    <div className="national-intel-head">
      <div><div className="eyebrow">AUTHORIZED AGRICULTURE OFFICIALS</div><h2>National Agriculture Intelligence</h2><p>Verified crop-health trends and aggregated farm observations across Rwanda.</p></div>
      <div className="national-intel-shield"><ShieldCheck size={21}/></div>
    </div>
    <div className="national-intel-privacy"><ShieldCheck size={16}/><span>Privacy protected: no farmer names, contact details, farm coordinates or individual report descriptions are shown. Small groups are suppressed.</span></div>
    {loading ? <p className="national-intel-muted">Loading national crop-health data…</p> : error ? <div className="national-intel-error"><span>{error}</span><button onClick={() => void load()}><RefreshCw size={14}/> Retry</button></div> : data && <>
      <div className="national-intel-summary">
        <div><span>Observations · last {data.periodDays} days</span><strong>{data.totalReports ?? "—"}</strong></div>
        <div><span>Verified observations</span><strong>{data.verifiedReports ?? "—"}</strong></div>
        <div><span>Active advisory alerts</span><strong>{data.activeAlerts ?? "—"}</strong></div>
      </div>
      <RwandaDistrictPlot points={data.districtMap}/>
      <VerifiedTrend items={data.verifiedMonthlyTrend}/>
      <div className="national-intel-grid">
        <RankedList title="Submitted reports by district" items={data.districts}/>
        <RankedList title="Crops reported" items={data.crops}/>
        <RankedList title="Frequently suspected issues" items={data.suspectedIssues}/>
      </div>
      <div className="national-intel-status"><strong>Unverified report workflow</strong><span>New: {data.statuses.OPEN ?? "fewer than 3"}</span><span>Monitoring: {data.statuses.MONITORING ?? "fewer than 3"}</span><span>Resolved: {data.statuses.RESOLVED ?? "fewer than 3"}</span></div>
      <p className="national-intel-disclaimer"><AlertTriangle size={14}/>{data.notice}</p>
      <p className="national-intel-updated">Updated {new Date(data.generatedAt).toLocaleString()} · District-centre coordinates: <a href="https://github.com/open-admin-data/rwanda-administrative-divisions" target="_blank" rel="noreferrer">Open Admin Data (CC BY 4.0)</a></p>
    </>}
  </section>;
}
