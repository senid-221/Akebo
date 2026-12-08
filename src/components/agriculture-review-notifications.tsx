"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCircle2, ClipboardCheck, RefreshCw, ShieldCheck, XCircle } from "lucide-react";

type Notice = { id: string; title: string; message: string; type: string; readAt: string | null; createdAt: string };
type Review = {
  id: string; crop: string; suspectedIssue: string; severity: string; symptoms: string;
  affectedArea: number | null; observedAt: string; farm: { district: string | null; sector: string | null };
};

export function AgricultureReviewAndNotifications() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [noticeResponse, reviewResponse] = await Promise.all([
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/admin/disease-reviews", { cache: "no-store" }),
      ]);
      if (noticeResponse.ok) {
        const noticeData = await noticeResponse.json();
        setNotices(noticeData.notifications ?? []);
      }
      if (reviewResponse.ok) {
        const reviewData = await reviewResponse.json();
        setReviews(reviewData.reports ?? []);
        setAuthorized(true);
      } else if (reviewResponse.status === 403 || reviewResponse.status === 401) {
        setAuthorized(false);
      }
    } catch {
      setError("Some agriculture updates could not be loaded.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function markRead(notice: Notice) {
    if (notice.readAt) return;
    const response = await fetch("/api/notifications", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: notice.id }),
    });
    if (response.ok) setNotices(current => current.map(item => item.id === notice.id ? { ...item, readAt: new Date().toISOString() } : item));
  }

  async function review(report: Review, reviewStatus: "VERIFIED" | "DISMISSED") {
    setBusyId(report.id); setError("");
    try {
      const response = await fetch("/api/admin/disease-reviews", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: report.id, reviewStatus, reviewNotes: notes[report.id] ?? "" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save review.");
      setReviews(current => current.filter(item => item.id !== report.id));
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save review."); }
    finally { setBusyId(""); }
  }

  const unread = notices.filter(item => !item.readAt).length;
  if (!loading && !error && !notices.length && !reviews.length && !authorized) return null;

  return <div className="agri-review-notifications">
    {(notices.length > 0 || loading) && <section className="agri-notice-panel">
      <div className="agri-review-head"><div><div className="eyebrow">FARM UPDATES</div><h2><Bell size={17}/> Notifications {unread > 0 ? <small>{unread} new</small> : null}</h2><p>Messages about your farm records and crop-health reports.</p></div><button onClick={() => void load()} aria-label="Refresh notifications"><RefreshCw size={15}/></button></div>
      {loading ? <p className="agri-review-muted">Loading notifications…</p> : notices.map(item => <article className={`agri-notice-item ${item.readAt ? "read" : "unread"}`} key={item.id} onClick={() => void markRead(item)}>
        <div><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
        {!item.readAt && <span className="agri-notice-dot"/>}
      </article>)}
    </section>}
    {authorized && <section className="agri-review-panel">
      <div className="agri-review-head"><div><div className="eyebrow">AUTHORIZED OFFICIAL WORKSPACE</div><h2><ClipboardCheck size={18}/> Crop-health report review</h2><p>Review submitted observations before marking them verified or dismissed.</p></div><span className="agri-review-count">{reviews.length} pending</span></div>
      <div className="agri-review-safety"><ShieldCheck size={15}/> Review decisions are recorded against the signed-in allowlisted official. Verification applies to this observation only; it does not declare a district outbreak.</div>
      {loading ? <p className="agri-review-muted">Loading reports…</p> : reviews.length === 0 ? <p className="agri-review-muted">No pending reports need review.</p> : reviews.map(report => <article className="agri-review-card" key={report.id}>
        <div className="agri-review-card-head"><div><strong>{report.crop} · {report.suspectedIssue}</strong><small>{report.farm.district || "District not supplied"}{report.farm.sector ? ` · ${report.farm.sector}` : ""} · {new Date(report.observedAt).toLocaleDateString()}</small></div><span className={`disease-severity ${report.severity.toLowerCase()}`}>{report.severity}</span></div>
        <p>{report.symptoms}</p>
        {report.affectedArea ? <small className="agri-review-muted">Affected area reported: {report.affectedArea} ha</small> : null}
        <label className="agri-review-note">Review note (optional)<textarea rows={2} maxLength={1000} value={notes[report.id] ?? ""} onChange={event => setNotes(current => ({ ...current, [report.id]: event.target.value }))} placeholder="Record findings or recommended follow-up…"/></label>
        <div className="agri-review-actions"><button disabled={busyId === report.id} onClick={() => void review(report, "DISMISSED")}><XCircle size={14}/> Not verified</button><button disabled={busyId === report.id} onClick={() => void review(report, "VERIFIED")}><CheckCircle2 size={14}/> Verify observation</button></div>
      </article>)}
    </section>}
    {error && <p className="auth-error">{error}</p>}
  </div>;
}
