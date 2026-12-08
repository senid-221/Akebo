"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FlaskConical } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { SoilIntelligence } from "@/components/soil-intelligence";

type Field = { id: string; name: string };
type Farm = { id: string; name: string; fields: Field[] };

function SoilPageContent() {
  const [farms,setFarms] = useState<Farm[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  useEffect(() => {
    let active=true;
    async function load() {
      try {
        const response=await fetch("/api/farms",{cache:"no-store"});
        const data=await response.json();
        if(!response.ok) throw new Error(data.error || "Could not load farms.");
        const records=await Promise.all((data.farms ?? []).map(async (farm: {id:string;name:string}) => {
          const fieldsResponse=await fetch(`/api/farms/${farm.id}/fields`,{cache:"no-store"});
          const fieldsData=await fieldsResponse.json();
          if(!fieldsResponse.ok) throw new Error(fieldsData.error || `Could not load fields for ${farm.name}.`);
          return {id:farm.id,name:farm.name,fields:fieldsData.fields ?? []};
        }));
        if(active) setFarms(records);
      } catch(err) { if(active) setError(err instanceof Error ? err.message : "Could not load soil workspace."); }
      finally { if(active) setLoading(false); }
    }
    void load();
    return () => {active=false;};
  },[]);
  const fieldCount=farms.reduce((n,farm)=>n+farm.fields.length,0);
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">SOIL & SENSOR INTELLIGENCE</div><h1>Soil monitoring</h1><p>Laboratory soil records and connected field sensor readings.</p></div><div className="akebo-page-symbol"><FlaskConical size={22}/></div></header>
    <section className="akebo-metrics"><article><span>Registered farms</span><strong>{loading?"—":farms.length}</strong><small>Private to your account</small></article><article><span>Managed fields</span><strong>{loading?"—":fieldCount}</strong><small>Fields available for soil records</small></article><article><span>Data integrity</span><strong>Evidence-led</strong><small>Source, units and timestamps retained</small></article></section>
    {error && <p className="akebo-error" role="alert">{error}</p>}
    {loading ? <section className="akebo-farm-panel"><div className="akebo-empty">Loading farms and field records…</div></section> : farms.length && fieldCount ? <SoilIntelligence farms={farms}/> : <section className="akebo-farm-panel"><div className="akebo-empty"><FlaskConical size={30}/><strong>{farms.length ? "No fields registered" : "Register a farm first"}</strong><span>Soil tests and live sensor devices must be attached to a field. Add a farm and at least one field to begin.</span><Link className="akebo-primary" href="/farms">Open farm register</Link></div></section>}
    <footer className="akebo-page-foot">AKEBO stores measurements and reported units; it does not invent live sensor values or replace laboratory analysis.</footer>
  </main>;
}
export default function SoilPage(){return <AuthShell showWorkspace={false}><SoilPageContent/></AuthShell>;}
