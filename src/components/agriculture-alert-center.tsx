"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Send, ShieldCheck, RefreshCw } from "lucide-react";

type AlertItem = {
  id: string; title: string; district: string; crop: string | null; level: string;
  expiresAt: string; createdAt: string;
};

export function AgricultureAlertCenter() {
  const [districts, setDistricts] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [district, setDistrict] = useState("");
  const [crop, setCrop] = useState("");
  const [level, setLevel] = useState("ADVISORY");
  const [expiresInDays, setExpiresInDays] = useState("3");
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/agriculture-alerts", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) {
        setAuthorized(false);
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load alerts.");
      setAuthorized(true);
      setDistricts(data.districts ?? []);
      setAlerts(data.alerts ?? []);
      setDistrict(current => current || data.districts?.[0] || "");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Could not load alerts.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setFeedback("");
    try {
      const response = await fetch("/api/admin/agriculture-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title, message, district, crop: crop.trim() || null, level,
          expiresInDays: Number(expiresInDays),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send alert.");
      setFeedback(`Alert sent to ${data.recipientCount} farmer account(s) with matching farm records.`);
      setTitle("");
      setMessage("");
      await load();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Could not send alert.");
    } finally { setSending(false); }
  }

  if (!loading && !authorized) return null;

  return <section className="agri-alert-center">
    <div className="agri-alert-head">
      <div><div className="eyebrow">AUTHORIZED AGRICULTURE OFFICIALS</div><h2><BellRing size={18}/> Agricultural Alert & Response</h2><p>Send time-limited crop-health advisories to farmer accounts with matching farm records.</p></div>
      <button type="button" onClick={() => void load()} aria-label="Refresh alerts"><RefreshCw size={15}/></button>
    </div>
    <div className="agri-alert-safety"><ShieldCheck size={15}/> Alerts are advisory messages, not automatic outbreak declarations. Only accounts with farms in the selected district are notified. Selecting a crop narrows recipients to farms with that crop recorded.</div>
    {loading ? <p className="agri-alert-muted">Loading alert center…</p> : <>
      <form className="agri-alert-form" onSubmit={submit}>
        <label>Alert title<input required minLength={5} maxLength={120} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Monitor unusual leaf symptoms"/></label>
        <div className="agri-alert-form-grid">
          <label>District<select required value={district} onChange={event => setDistrict(event.target.value)}><option value="">Select district</option>{districts.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Crop (optional)<input maxLength={80} value={crop} onChange={event => setCrop(event.target.value)} placeholder="e.g. Maize"/></label>
          <label>Priority<select value={level} onChange={event => setLevel(event.target.value)}><option value="ADVISORY">Advisory</option><option value="WATCH">Watch</option><option value="URGENT">Urgent</option></select></label>
          <label>Valid for<select value={expiresInDays} onChange={event => setExpiresInDays(event.target.value)}><option value="1">1 day</option><option value="3">3 days</option><option value="7">7 days</option></select></label>
        </div>
        <label>Guidance for farmers<textarea required minLength={20} maxLength={1500} rows={4} value={message} onChange={event => setMessage(event.target.value)} placeholder="Explain what farmers should observe, safe prevention steps, and where to seek local agronomist support. Avoid unverified pesticide instructions."/></label>
        <div className="agri-alert-form-footer"><span>Only matching registered farm accounts will receive an in-app notification.</span><button type="submit" disabled={sending || !district}><Send size={14}/>{sending ? "Sending…" : "Send alert"}</button></div>
      </form>
      {feedback && <p className="agri-alert-feedback" role="status">{feedback}</p>}
      <div className="agri-alert-history"><h3>Recent active alerts</h3>{alerts.length ? alerts.map(alert => <article key={alert.id}><div><strong>{alert.title}</strong><small>{alert.district}{alert.crop ? ` · ${alert.crop}` : " · All recorded crops"} · {new Date(alert.createdAt).toLocaleDateString()}</small></div><span className={`agri-alert-level ${alert.level.toLowerCase()}`}>{alert.level}</span><small>Expires {new Date(alert.expiresAt).toLocaleDateString()}</small></article>) : <p className="agri-alert-muted">No active alerts have been issued.</p>}</div>
    </>}
  </section>;
}
