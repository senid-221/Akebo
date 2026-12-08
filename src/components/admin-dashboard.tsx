"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowLeft, BellRing, CheckCircle2, RefreshCw, ShieldCheck, Sprout, Wifi } from "lucide-react";

type Review = { id: string; crop: string; suspectedIssue: string; severity: string; symptoms: string; affectedArea: number | null; observedAt: string; createdAt: string; farm: { district: string | null; sector: string | null } };
type Alert = { id: string; title: string; district: string; crop: string | null; level: string; expiresAt: string; createdAt: string };
type Intelligence = { totalReports: number | null; verifiedReports: number | null; activeAlerts: number | null; privacyThreshold: number; generatedAt: string; notice: string };

export function AdminDashboard({ adminEmail, sensorAdmin, agricultureOfficial }: { adminEmail: string; sensorAdmin: boolean; agricultureOfficial: boolean }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [intelligence, setIntelligence] = useState<Intelligence | null>(null);
  const [loading, setLoading] = useState(agricultureOfficial);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [district, setDistrict] = useState("");
  const [crop, setCrop] = useState("");
  const [level, setLevel] = useState("ADVISORY");
  const [expiresInDays, setExpiresInDays] = useState("3");

  const load = useCallback(async () => {
    if (!agricultureOfficial) return;
    setError("");
    try {
      const [reviewRes, alertRes, intelligenceRes] = await Promise.all([
        fetch("/api/admin/disease-reviews", { cache: "no-store" }),
        fetch("/api/admin/agriculture-alerts", { cache: "no-store" }),
        fetch("/api/admin/agriculture-intelligence", { cache: "no-store" }),
      ]);
      const [reviewData, alertData, intelligenceData] = await Promise.all([reviewRes.json(), alertRes.json(), intelligenceRes.json()]);
      if (!reviewRes.ok) throw new Error(reviewData.error || "Could not load disease review queue.");
      if (!alertRes.ok) throw new Error(alertData.error || "Could not load agriculture alerts.");
      if (!intelligenceRes.ok) throw new Error(intelligenceData.error || "Could not load national intelligence.");
      setReviews(reviewData.reports ?? []);
      setAlerts(alertData.alerts ?? []);
      setDistricts(alertData.districts ?? []);
      setIntelligence(intelligenceData);
      setDistrict(current => current || alertData.districts?.[0] || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load admin records.");
    } finally { setLoading(false); }
  }, [agricultureOfficial]);

  useEffect(() => { void load(); }, [load]);

  async function review(reportId: string, reviewStatus: "VERIFIED" | "DISMISSED") {
    setBusy(reportId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/disease-reviews", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reportId, reviewStatus }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save review.");
      setNotice("Review decision saved and farmer notified.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save review."); }
    finally { setBusy(""); }
  }

  async function issueAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy("alert"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/agriculture-alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, message, district, crop: crop || null, level, expiresInDays: Number(expiresInDays) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not publish alert.");
      setNotice(`Alert published to ${data.recipientCount} matching farmer account(s).`);
      setTitle(""); setMessage(""); setCrop("");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not publish alert."); }
    finally { setBusy(""); }
  }

  return <main className="akebo-admin-page">
    <header className="akebo-admin-header">
      <Link href="/" className="akebo-admin-back"><ArrowLeft size={15}/> AKEBO workspace</Link>
      <div><span className="akebo-admin-eyebrow">CONTROL CENTRE</span><h1>Administration</h1><p>Manage sensor access, review crop observations and publish verified agriculture advisories.</p></div>
      <div className="akebo-admin-account"><ShieldCheck size={14}/> {adminEmail}</div>
    </header>
    <section className="akebo-admin-stats">
      {sensorAdmin && <div><small>Device operations</small><strong><Wifi size={18}/> Enabled</strong><Link href="/admin/soil-sensors">Open sensor management →</Link></div>}
      {agricultureOfficial && <div><small>Pending crop reviews</small><strong>{loading ? "…" : reviews.length}</strong></div>}
      {agricultureOfficial && <div><small>Verified observations</small><strong>{loading ? "…" : intelligence?.verifiedReports ?? "Suppressed"}</strong></div>}
      {agricultureOfficial && <div><small>Active advisories</small><strong>{loading ? "…" : intelligence?.activeAlerts ?? "Suppressed"}</strong></div>}
    </section>
    <div className="akebo-admin-toolbar"><span>Signed in as {adminEmail}</span><button type="button" onClick={() => void load()} disabled={loading || !agricultureOfficial}><RefreshCw size={14}/> Refresh</button></div>
    {error && <div className="akebo-admin-error" role="alert">{error}</div>}
    {notice && <div className="akebo-admin-notice" role="status">{notice}</div>}
    {agricultureOfficial && <>
      <section className="akebo-admin-section">
        <div className="akebo-admin-section-head"><div><span className="akebo-admin-eyebrow">OFFICIAL REVIEW</span><h2>Crop observation queue</h2><p>Review farmer-submitted reports. Verification does not automatically confirm a wider outbreak.</p></div><span className="akebo-admin-count">{reviews.length} pending</span></div>
        {loading ? <div className="akebo-admin-empty">Loading review queue…</div> : reviews.length === 0 ? <div className="akebo-admin-empty"><CheckCircle2 size={22}/> No pending observations require review.</div> : <div className="akebo-admin-device-list">{reviews.map(report => <article className="akebo-admin-device" key={report.id}>
          <div className="akebo-admin-device-top"><div><h2>{report.crop} · {report.suspectedIssue}</h2><p>{report.farm.district || "District not recorded"}{report.farm.sector ? ` · ${report.farm.sector}` : ""} · observed {new Date(report.observedAt).toLocaleDateString()}</p></div><span className="akebo-admin-status">{report.severity}</span></div>
          <p className="akebo-admin-report-text">{report.symptoms}</p>
          <div className="akebo-admin-device-footer"><span>{report.affectedArea == null ? "Affected area not recorded" : `${report.affectedArea} ha reported`}</span><div><button type="button" disabled={busy === report.id} onClick={() => void review(report.id, "DISMISSED")}>Dismiss</button><button type="button" disabled={busy === report.id} onClick={() => void review(report.id, "VERIFIED")}>{busy === report.id ? "Saving…" : "Verify observation"}</button></div></div>
        </article>)}</div>}
      </section>
      <section className="akebo-admin-section">
        <div className="akebo-admin-section-head"><div><span className="akebo-admin-eyebrow">PUBLIC ADVISORIES</span><h2>Publish agriculture alert</h2><p>Alerts are sent only to farmer accounts matching the selected district and optional crop.</p></div><BellRing size={20}/></div>
        <form className="akebo-admin-alert-form" onSubmit={issueAlert}>
          <label>Alert title<input value={title} onChange={e => setTitle(e.target.value)} minLength={5} maxLength={120} required placeholder="Short advisory title"/></label>
          <label>District<select value={district} onChange={e => setDistrict(e.target.value)} required><option value="">Choose district</option>{districts.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Crop (optional)<input value={crop} onChange={e => setCrop(e.target.value)} maxLength={80} placeholder="e.g. Maize"/></label>
          <label>Severity<select value={level} onChange={e => setLevel(e.target.value)}><option value="ADVISORY">Advisory</option><option value="WATCH">Watch</option><option value="URGENT">Urgent</option></select></label>
          <label>Valid for<select value={expiresInDays} onChange={e => setExpiresInDays(e.target.value)}><option value="1">1 day</option><option value="3">3 days</option><option value="7">7 days</option></select></label>
          <label className="wide">Message<textarea value={message} onChange={e => setMessage(e.target.value)} minLength={20} maxLength={1500} required rows={4} placeholder="Include the source, affected area and practical guidance. Avoid unsupported diagnosis or treatment claims."/></label>
          <button className="akebo-admin-primary" type="submit" disabled={busy === "alert" || !district}>{busy === "alert" ? "Publishing…" : "Publish advisory"}</button>
        </form>
      </section>
      <section className="akebo-admin-section">
        <div className="akebo-admin-section-head"><div><span className="akebo-admin-eyebrow">NATIONAL VIEW</span><h2>Agriculture intelligence</h2><p>Aggregated data with small groups suppressed for privacy.</p></div><Activity size={20}/></div>
        {intelligence && <div className="akebo-admin-intelligence"><div><small>Reports in last 365 days</small><strong>{intelligence.totalReports ?? "Suppressed"}</strong></div><div><small>Verified reports</small><strong>{intelligence.verifiedReports ?? "Suppressed"}</strong></div><div><small>Active alerts</small><strong>{intelligence.activeAlerts ?? "Suppressed"}</strong></div></div>}
        {intelligence && <p className="akebo-admin-disclaimer"><AlertTriangle size={14}/> {intelligence.notice}</p>}
      </section>
      <section className="akebo-admin-section"><div className="akebo-admin-section-head"><div><h2>Recent advisories</h2><p>Current published alerts.</p></div></div>{alerts.length ? <div className="akebo-admin-device-list">{alerts.map(alert => <article className="akebo-admin-device" key={alert.id}><div className="akebo-admin-device-top"><div><h2>{alert.title}</h2><p>{alert.district}{alert.crop ? ` · ${alert.crop}` : ""} · {alert.level}</p></div><span className="akebo-admin-status">{new Date(alert.expiresAt).toLocaleDateString()}</span></div></article>)}</div> : <div className="akebo-admin-empty">No active advisories.</div>}</section>
    </>}
    {!agricultureOfficial && <div className="akebo-admin-empty">Your account has device administration access. Use the sensor management workspace to monitor and control registered devices.</div>}
    <footer className="akebo-admin-disclaimer">AKEBO administration · Access is restricted by server-side email allowlists. All review decisions and alerts are recorded.</footer>
  </main>;
}
