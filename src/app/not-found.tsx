import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="akebo-system-page">
      <section className="akebo-system-card" aria-labelledby="not-found-title">
        <span className="akebo-system-icon"><SearchX size={24} /></span>
        <p className="akebo-system-eyebrow">404 · PAGE NOT FOUND</p>
        <h1 id="not-found-title">This page is not available</h1>
        <p>The page may have moved, the link may be incorrect, or you may not have access to it.</p>
        <Link className="akebo-system-action" href="/"><ArrowLeft size={15} /> Back to AKEBO</Link>
      </section>
    </main>
  );
}
