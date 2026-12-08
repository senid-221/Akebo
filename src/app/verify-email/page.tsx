"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

export default function VerifyEmailPage() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [message, setMessage] = useState("Verifying your email…");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!token) { setMessage("Verification link is missing."); setError(true); return; }
    fetch("/api/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not verify email.");
        setMessage("Email verified. Your AKEBO account is ready.");
      })
      .catch(err => { setMessage(err instanceof Error ? err.message : "Verification failed."); setError(true); });
  }, [token]);

  return <main className="auth-screen"><section className="auth-card"><h1>Email verification</h1><p className={error ? "auth-error" : "auth-muted"}>{message}</p><Link className="auth-submit" href="/">Continue to AKEBO</Link></section></main>;
}
