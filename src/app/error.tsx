"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("AKEBO route error:", error);
  }, [error]);

  return (
    <main className="akebo-system-page">
      <section className="akebo-system-card" role="alert" aria-labelledby="route-error-title">
        <span className="akebo-system-icon is-error"><AlertTriangle size={24} /></span>
        <p className="akebo-system-eyebrow">APPLICATION ERROR</p>
        <h1 id="route-error-title">We couldn’t load this page</h1>
        <p>An unexpected error occurred. Your saved farm records have not been intentionally changed.</p>
        {error.digest && <small className="akebo-system-reference">Reference: {error.digest}</small>}
        <button className="akebo-system-action" onClick={() => reset()}><RefreshCw size={15} /> Try again</button>
      </section>
    </main>
  );
}
