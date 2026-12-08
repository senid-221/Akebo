"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("AKEBO global application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main className="akebo-system-page">
          <section className="akebo-system-card" role="alert" aria-labelledby="global-error-title">
            <span className="akebo-system-icon is-error"><AlertTriangle size={24} /></span>
            <p className="akebo-system-eyebrow">SYSTEM ERROR</p>
            <h1 id="global-error-title">AKEBO is temporarily unavailable</h1>
            <p>An unexpected system error interrupted this page. Please try again.</p>
            {error.digest && <small className="akebo-system-reference">Reference: {error.digest}</small>}
            <button className="akebo-system-action" onClick={() => reset()}><RefreshCw size={15} /> Reload application</button>
          </section>
        </main>
      </body>
    </html>
  );
}
