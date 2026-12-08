"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Notification = { id: string; title: string; message: string; type: string; readAt: string | null; createdAt: string };

function NotificationsContent() {
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load notifications.");
      setItems(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load notifications."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function markRead(item: Notification) {
    if (item.readAt) return;
    setBusy(item.id); setError("");
    try {
      const response = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notificationId: item.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update notification.");
      setItems(current => current.map(entry => entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry));
      setUnreadCount(count => Math.max(0, count - 1));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update notification."); }
    finally { setBusy(""); }
  }

  return <main className="akebo-page notifications-page">
    <header className="akebo-page-header"><div><Link href="/" className="akebo-back-link">← Back to dashboard</Link><div className="akebo-eyebrow">FARM UPDATES</div><h1>Notifications</h1><p>Updates about your farm records, sensor devices and agriculture advisories.</p></div><div className="notifications-count"><Bell size={16}/> {unreadCount} unread</div></header>
    <section className="akebo-page-panel">
      <div className="notifications-toolbar"><span>{items.length} recent notifications</span><button type="button" onClick={() => void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
      {error && <p className="akebo-inline-error" role="alert">{error}</p>}
      {loading ? <div className="akebo-empty-state">Loading notifications…</div> : items.length === 0 ? <div className="akebo-empty-state"><Bell size={26}/><strong>No notifications yet</strong><span>New farm updates and advisories will appear here.</span></div> : <div className="notifications-list">{items.map(item => <article className={item.readAt ? "notification-item read" : "notification-item unread"} key={item.id}><div className="notification-icon"><Bell size={16}/></div><div className="notification-body"><div className="notification-title">{item.title}</div><p>{item.message}</p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time></div><div className="notification-actions">{item.readAt ? <span>Read</span> : <button type="button" disabled={busy === item.id} onClick={() => void markRead(item)}><CheckCheck size={14}/>{busy === item.id ? "Saving…" : "Mark read"}</button>}</div></article>)}</div>}
    </section>
  </main>;
}

export default function NotificationsPage() {
  return <AuthShell showWorkspace={false}><NotificationsContent /></AuthShell>;
}
