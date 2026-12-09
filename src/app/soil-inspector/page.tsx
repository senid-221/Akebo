"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { SoilIntelligence } from "@/components/soil-intelligence";

type Farm = { id: string; name: string; fields: Array<{ id: string; name: string }> };

function InspectorWorkspace() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    fetch("/api/soil-inspector/fields", { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load assigned fields.");
        if (mounted) setFarms(data.farms ?? []);
      })
      .catch(err => { if (mounted) setError(err instanceof Error ? err.message : "Could not load inspector workspace."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);
  const count = farms.reduce((total, farm) => total + farm.fields.length, 0);
  return <main className="akebo-page">
    <header className="akebo-page-head">
      <div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">FIELD INSPECTION ROLE</div><h1>Soil Inspector</h1><p>Inspect assigned fields, record soil measurements, and review connected sensor readings.</p></div>
      <div className="akebo-page-symbol"><ClipboardCheck size={22}/></div>
    </header>
    <section className="akebo-metrics"><article><span>Assigned farms</span><strong>{loading ? "—" : farms.length}</strong></article><article><span>Assigned fields</span><strong>{loading ? "—" : count}</strong></article></section>
    {error && <p className="akebo-error" role="alert">{error}</p>}
    {loading ? <section className="akebo-farm-panel"><div className="akebo-empty">Loading assigned fields…</div></section> : count ? <SoilIntelligence farms={farms} inspectorMode/> : <section className="akebo-farm-panel"><div className="akebo-empty"><ClipboardCheck size={30}/><strong>No fields assigned yet</strong><span>A farm owner must add your registered AKEBO account as a soil inspector for one or more fields.</span><Link className="akebo-primary" href="/soil">Open soil workspace</Link></div></section>}
  </main>;
}
export default function SoilInspectorPage(){return <AuthShell showWorkspace={false}><InspectorWorkspace/></AuthShell>;}
