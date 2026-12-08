"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { AgasekeMark } from "@/components/agaseke-mark";
import { AIWorkspace } from "@/components/ai-workspace";

type User = { id: string; name: string; email: string };
type Farm = { id: string; name: string; district: string | null; sector: string | null; areaHectare: number | null; _count?: { fields: number } };

export function AuthShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<"loading" | "signed-out" | "signed-in" | "error">("loading");
  const [mode, setMode] = useState<"login" | "register">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then(async response => {
      if (response.status === 401) { setStatus("signed-out"); return; }
      if (!response.ok) throw new Error("Could not connect to the AKEBO database.");
      const data = await response.json();
      if (data.user) { setUser(data.user); setStatus("signed-in"); }
      else setStatus("signed-out");
    }).catch(() => { setError("Database or server is not ready. Please check the deployment environment."); setStatus("error"); });
  }, []);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode === "register" ? "register" : "login"}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authentication failed.");
      setUser(data.user); setStatus("signed-in"); setPassword("");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not sign in."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    try { await fetch("/api/auth/logout", { method: "POST" }); } finally { setUser(null); setStatus("signed-out"); }
  }

  if (status === "loading") return <div className="auth-loading"><AgasekeMark/><span>Loading AKEBO…</span></div>;
  if (status === "error") return <div className="auth-screen"><div className="auth-card"><AgasekeMark/><h1>AKEBO AI Agriculture</h1><p className="auth-muted">{error}</p><button className="auth-submit" onClick={() => location.reload()}>Retry connection</button></div></div>;
  if (status === "signed-out") return <div className="auth-screen"><div className="auth-card"><AgasekeMark/><div className="auth-eyebrow">SMART FARMING FOR RWANDA</div><h1>{mode === "register" ? "Create your farmer account" : "Welcome back"}</h1><p className="auth-muted">Your farms, crop records and agriculture assistant in one secure workspace.</p><form onSubmit={submitAuth} className="auth-form">{mode === "register" && <label>Full name<input value={name} onChange={e => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} placeholder="Your name"/></label>}<label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required maxLength={254} placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 10 : 1} maxLength={128} placeholder={mode === "register" ? "At least 10 characters" : "Your password"}/></label>{error && <p className="auth-error">{error}</p>}<button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}</button></form><p className="auth-switch">{mode === "register" ? "Already have an account?" : "New to AKEBO?"} <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }}> {mode === "register" ? "Sign in" : "Create account"}</button></p><p className="auth-small">Use a unique password. Email verification and password recovery will be added before public launch.</p></div></div>;

  return <><div className="accountbar"><span>Signed in as <strong>{user?.name}</strong><small>{user?.email}</small></span><button onClick={signOut}>Sign out</button></div>{children}<FarmWorkspace/><AIWorkspace/></>;
}

function FarmWorkspace() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [area, setArea] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadFarms() {
    const response = await fetch("/api/farms", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load your farms.");
    setFarms(data.farms ?? []);
  }

  useEffect(() => { loadFarms().catch(err => setError(err.message)).finally(() => setLoading(false)); }, []);

  async function createFarm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    try {
      const response = await fetch("/api/farms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, district: district || null, areaHectare: area ? Number(area) : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create farm.");
      setFarms(current => [data.farm, ...current]); setName(""); setDistrict(""); setArea(""); setShowForm(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create farm."); }
    finally { setSaving(false); }
  }

  return <section className="farm-workspace" id="farm-workspace"><div className="farm-workspace-head"><div><div className="auth-eyebrow">YOUR AGRICULTURE RECORDS</div><h2>My farms</h2><p>Saved in your account. Only you can access your farm records.</p></div><button className="auth-submit compact" onClick={() => setShowForm(v => !v)}>{showForm ? "Cancel" : "+ Add farm"}</button></div>{showForm && <form className="farm-form" onSubmit={createFarm}><label>Farm name<input value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={120} placeholder="e.g. Umurima wanjye"/></label><label>District<input value={district} onChange={e => setDistrict(e.target.value)} maxLength={100} placeholder="District"/></label><label>Area (hectares)<input type="number" min="0.01" max="100000" step="0.01" value={area} onChange={e => setArea(e.target.value)} placeholder="Optional"/></label><button className="auth-submit compact" disabled={saving}>{saving ? "Saving…" : "Save farm"}</button></form>}{error && <p className="auth-error">{error}</p>}{loading ? <p className="auth-muted">Loading your farms…</p> : farms.length ? <div className="farm-list">{farms.map(farm => <div className="farm-list-item" key={farm.id}><div className="farm-list-icon">♧</div><div><strong>{farm.name}</strong><small>{[farm.district, farm.sector].filter(Boolean).join(" · ") || "Location not added"}{farm.areaHectare ? ` · ${farm.areaHectare} ha` : ""}</small></div><span>{farm._count?.fields ?? 0} fields</span></div>)}</div> : <div className="farm-empty">No farms saved yet. Add your first farm to begin recording crops and farm activities.</div>}</section>;
}
