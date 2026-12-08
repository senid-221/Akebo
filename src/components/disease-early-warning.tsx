"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, MapPinned, Plus, RefreshCw } from "lucide-react";

type Farm = { id: string; name: string; district: string | null };
type Report = {
  id: string;
  crop: string;
  suspectedIssue: string;
  severity: "LOW" | "MODERATE" | "HIGH";
  symptoms: string;
  affectedArea: number | null;
  observedAt: string;
  status: "OPEN" | "MONITORING" | "RESOLVED";
  reviewStatus?: "PENDING" | "VERIFIED" | "DISMISSED";
};

const severityLabel: Record<Report["severity"], string> = {
  LOW: "Low",
  MODERATE: "Moderate",
  HIGH: "High",
};
const statusLabel: Record<Report["status"], string> = {
  OPEN: "New",
  MONITORING: "Monitoring",
  RESOLVED: "Resolved",
};

export function DiseaseEarlyWarning() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [farmId, setFarmId] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [crop, setCrop] = useState("");
  const [issue, setIssue] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [severity, setSeverity] = useState<Report["severity"]>("MODERATE");
  const [affectedArea, setAffectedArea] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/farms", { cache: "no-store" })
      .then(response => response.ok ? response.json() : Promise.reject(new Error("Could not load farms.")))
      .then(data => {
        const items: Farm[] = data.farms ?? [];
        setFarms(items);
        setFarmId(items[0]?.id ?? "");
      })
      .catch(err => setError(err instanceof Error ? err.message : "Could not load farms."))
      .finally(() => setLoading(false));
  }, []);

  const loadReports = useCallback(async (id: string) => {
    if (!id) { setReports([]); return; }
    const response = await fetch(`/api/farms/${id}/disease-reports`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load reports.");
    setReports(data.reports ?? []);
  }, []);

  useEffect(() => {
    if (!farmId) return;
    loadReports(farmId).catch(err => setError(err instanceof Error ? err.message : "Could not load reports."));
  }, [farmId, loadReports]);

  const activeCount = reports.filter(report => report.status !== "RESOLVED").length;
  const highCount = reports.filter(report => report.severity === "HIGH" && report.status !== "RESOLVED").length;
  const cropSummary = useMemo(() => {
    const counts = new Map<string, number>();
    reports.filter(report => report.status !== "RESOLVED").forEach(report => counts.set(report.crop, (counts.get(report.crop) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [reports]);

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!farmId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/farms/${farmId}/disease-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crop: crop.trim(),
          suspectedIssue: issue.trim(),
          symptoms: symptoms.trim(),
          severity,
          ...(affectedArea ? { affectedArea: Number(affectedArea) } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save report.");
      setReports(current => [data.report, ...current]);
      setCrop(""); setIssue(""); setSymptoms(""); setSeverity("MODERATE"); setAffectedArea("");
      setNotice("Disease observation saved to this farm.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save report."); }
    finally { setBusy(false); }
  }

  async function updateStatus(report: Report, status: Report["status"]) {
    setError(""); setNotice("");
    try {
      const response = await fetch(`/api/farms/${farmId}/disease-reports`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: report.id, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update report.");
      setReports(current => current.map(item => item.id === report.id ? data.report : item));
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update report."); }
  }

  return <section className="disease-warning" id="disease-warning">
    <div className="disease-warning-head">
      <div><div className="eyebrow">FARM HEALTH MONITORING</div><h2>Disease early warning</h2><p>Record crop symptoms, monitor unresolved observations and follow up on serious cases.</p></div>
      <div className="disease-warning-icon"><Activity size={21}/></div>
    </div>
    <div className="disease-warning-notice"><AlertTriangle size={16}/><span>These are private reports from your own farms, not verified diagnoses or community outbreak alerts. Contact an agronomist for confirmation, especially if damage is spreading.</span></div>
    {loading ? <div className="farm-empty">Loading farms…</div> : farms.length === 0 ? <div className="farm-empty"><MapPinned size={20}/> Add a farm first to start recording crop-health observations.</div> : <>
      <div className="disease-farm-select"><label>Farm<select value={farmId} onChange={event => setFarmId(event.target.value)}>{farms.map(farm => <option key={farm.id} value={farm.id}>{farm.name}{farm.district ? ` · ${farm.district}` : ""}</option>)}</select></label><div className="disease-kpis"><span><strong>{activeCount}</strong> active reports</span><span><strong>{highCount}</strong> high priority</span></div></div>
      <form className="disease-report-form" onSubmit={submitReport}>
        <h3><Plus size={16}/> Record a crop-health observation</h3>
        <div className="disease-form-grid">
          <label>Crop<input value={crop} onChange={event => setCrop(event.target.value)} required maxLength={100} placeholder="e.g. Maize, beans"/></label>
          <label>Suspected issue<input value={issue} onChange={event => setIssue(event.target.value)} required maxLength={160} placeholder="e.g. Leaf spots, unknown pest"/></label>
          <label>Priority<select value={severity} onChange={event => setSeverity(event.target.value as Report["severity"])}><option value="LOW">Low</option><option value="MODERATE">Moderate</option><option value="HIGH">High — spreading or severe</option></select></label>
          <label>Affected area (hectares, optional)<input type="number" min="0.01" max="100000" step="0.01" value={affectedArea} onChange={event => setAffectedArea(event.target.value)} placeholder="e.g. 0.25"/></label>
        </div>
        <label className="disease-symptoms-label">Observed symptoms<textarea value={symptoms} onChange={event => setSymptoms(event.target.value)} required minLength={5} maxLength={2000} rows={3} placeholder="Describe what you see, when it started and whether it is spreading…"/></label>
        <button className="auth-submit compact" disabled={busy || !farmId}>{busy ? "Saving…" : "Save observation"}</button>
      </form>
      {notice && <p className="disease-success">{notice}</p>}
      {error && <p className="auth-error">{error}</p>}
      <div className="disease-report-list-head"><div><h3>Farm observations</h3><p>Recent reports for the selected farm.</p></div><button type="button" className="disease-refresh" onClick={() => loadReports(farmId).catch(err => setError(err.message))}><RefreshCw size={14}/> Refresh</button></div>
      {reports.length === 0 ? <div className="farm-empty">No crop-health reports recorded for this farm yet.</div> : <div className="disease-report-list">{reports.map(report => <article className="disease-report-card" key={report.id}>
        <div className="disease-report-main"><div><strong>{report.crop} · {report.suspectedIssue}</strong><small>{new Date(report.observedAt).toLocaleDateString()} · {report.affectedArea ? `${report.affectedArea} ha affected · ` : ""}Priority: {severityLabel[report.severity]}</small></div><span className={`disease-severity ${report.severity.toLowerCase()}`}>{severityLabel[report.severity]}</span></div>
        <p>{report.symptoms}</p>
        <div className="disease-report-footer"><span>Status: {statusLabel[report.status]}{report.reviewStatus && report.reviewStatus !== "PENDING" ? ` · Official review: ${report.reviewStatus === "VERIFIED" ? "Verified" : "Not verified"}` : " · Awaiting official review"}</span><select aria-label="Update report status" value={report.status} onChange={event => updateStatus(report, event.target.value as Report["status"])}><option value="OPEN">New</option><option value="MONITORING">Monitoring</option><option value="RESOLVED">Resolved</option></select></div>
      </article>)}</div>}
      {cropSummary.length > 0 && <div className="disease-crop-summary"><strong>Open observations by crop</strong><span>{cropSummary.map(([name, count]) => `${name}: ${count}`).join(" · ")}</span></div>}
    </>}
  </section>;
}
