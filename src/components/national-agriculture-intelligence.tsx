"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, AlertTriangle, RefreshCw } from "lucide-react";

type Group = { name: string; count: number };
type Intelligence = {
  periodDays: number;
  generatedAt: string;
  totalReports: number | null;
  privacyThreshold: number;
  districts: Group[];
  crops: Group[];
  suspectedIssues: Group[];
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
      <div><div className="eyebrow">AUTHORIZED AGRICULTURE OFFICIALS</div><h2>National Agriculture Intelligence</h2><p>Aggregated crop-health observations submitted by participating farms.</p></div>
      <div className="national-intel-shield"><ShieldCheck size={21}/></div>
    </div>
    <div className="national-intel-privacy"><ShieldCheck size={16}/><span>Privacy protected: no farmer names, contact details, farm coordinates or individual report descriptions are shown. Small groups are suppressed.</span></div>
    {loading ? <p className="national-intel-muted">Loading aggregated reports…</p> : error ? <div className="national-intel-error"><span>{error}</span><button onClick={() => void load()}><RefreshCw size={14}/> Retry</button></div> : data && <>
      <div className="national-intel-summary">
        <div><span>Reports in last {data.periodDays} days</span><strong>{data.totalReports ?? "—"}</strong></div>
        <div><span>High-priority observations</span><strong>{data.severities.HIGH ?? "—"}</strong></div>
        <div><span>Under monitoring</span><strong>{data.statuses.MONITORING ?? "—"}</strong></div>
      </div>
      <div className="national-intel-grid">
        <RankedList title="Reports by district" items={data.districts}/>
        <RankedList title="Crops reported" items={data.crops}/>
        <RankedList title="Frequently suspected issues" items={data.suspectedIssues}/>
      </div>
      <div className="national-intel-status"><strong>Report status</strong><span>New: {data.statuses.OPEN ?? "fewer than 3"}</span><span>Monitoring: {data.statuses.MONITORING ?? "fewer than 3"}</span><span>Resolved: {data.statuses.RESOLVED ?? "fewer than 3"}</span></div>
      <p className="national-intel-disclaimer"><AlertTriangle size={14}/>{data.notice}</p>
      <p className="national-intel-updated">Updated {new Date(data.generatedAt).toLocaleString()}</p>
    </>}
  </section>;
}
