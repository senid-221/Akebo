"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token") || ""); }, []);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (!token) { setMessage("Reset link is missing or invalid."); return; }
    if (password !== confirm) { setMessage("Passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reset password.");
      setMessage(data.message); setPassword(""); setConfirm("");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not reset password."); }
    finally { setBusy(false); }
  }

  return <main className="auth-screen"><section className="auth-card"><h1>Choose a new password</h1><p className="auth-muted">Use at least 10 characters. Your existing sessions will be signed out.</p><form className="auth-form" onSubmit={submit}><label>New password<input type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)}/></label><label>Confirm password<input type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={confirm} onChange={e => setConfirm(e.target.value)}/></label><button className="auth-submit" disabled={busy}>{busy ? "Saving…" : "Reset password"}</button></form>{message && <p className="auth-muted">{message}</p>}<p className="auth-switch"><Link href="/">Back to sign in</Link></p></section></main>;
}
