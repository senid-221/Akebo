"use client";

import Link from "next/link";
import { useEffect, useState, FormEvent } from "react";
import { ArrowLeft, MapPin, Plus, Sprout, Tractor } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm = { id: string; name: string; district: string | null; sector: string | null; village?: string | null; areaHectare: number | null; _count?: { fields: number } };

function FarmsPageContent() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [sector, setSector] = useState("");
  const [village, setVillage] = useState("");
  const [area, setArea] = useState("");

  async function loadFarms() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/farms", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load farms.");
      setFarms(data.farms ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load farms."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadFarms(); }, []);

  async function createFarm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const response = await fetch("/api/farms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, district: district || null, sector: sector || null, village: village || null, areaHectare: area ? Number(area) : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create farm.");
      setFarms(current => [{ ...data.farm, _count: { fields: 0 } }, ...current]);
      setName(""); setDistrict(""); setSector(""); setVillage(""); setArea(""); setShowForm(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create farm."); }
    finally { setSaving(false); }
  }

  const totalArea = farms.reduce((sum, farm) => sum + (farm.areaHectare ?? 0), 0);
  const totalFields = farms.reduce((sum, farm) => sum + (farm._count?.fields ?? 0), 0);
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">FARM MANAGEMENT</div><h1>My farms & fields</h1><p>Manage registered farms, locations and field capacity.</p></div><button className="akebo-primary" onClick={() => setShowForm(value => !value)}><Plus size={16}/> Add farm</button></header>
    <section className="akebo-metrics"><article><span>Registered farms</span><strong>{loading ? "—" : farms.length}</strong><small>Your saved farm locations</small></article><article><span>Total fields</span><strong>{loading ? "—" : totalFields}</strong><small>Fields across your farms</small></article><article><span>Recorded area</span><strong>{loading ? "—" : totalArea.toLocaleString(undefined,{maximumFractionDigits:2}) + " ha"}</strong><small>Only areas you entered</small></article></section>
    {showForm && <form className="akebo-form" onSubmit={createFarm}><h2>Register a farm</h2><div className="akebo-form-grid"><label>Farm name<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Umurima w'iwacu"/></label><label>District<input value={district} onChange={e=>setDistrict(e.target.value)} maxLength={100} placeholder="District"/></label><label>Sector<input value={sector} onChange={e=>setSector(e.target.value)} maxLength={100} placeholder="Sector"/></label><label>Village<input value={village} onChange={e=>setVillage(e.target.value)} maxLength={100} placeholder="Village"/></label><label>Area (hectares)<input type="number" min="0.01" step="0.01" value={area} onChange={e=>setArea(e.target.value)} placeholder="Optional"/></label></div><div className="akebo-form-actions"><button type="button" className="akebo-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="akebo-primary" disabled={saving}>{saving ? "Saving…" : "Save farm"}</button></div></form>}
    {error && <p className="akebo-error" role="alert">{error}</p>}
    <section className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Farm register</h2><p>Data loaded from your AKEBO account</p></div><button className="akebo-secondary" onClick={()=>void loadFarms()}>Refresh</button></div>
      {loading ? <div className="akebo-empty">Loading farm records…</div> : farms.length ? <div className="akebo-farm-grid">{farms.map(farm=><article className="akebo-farm-card" key={farm.id}><div className="akebo-farm-card-icon"><Tractor size={19}/></div><div className="akebo-farm-card-body"><h3>{farm.name}</h3><p><MapPin size={13}/>{[farm.village,farm.sector,farm.district].filter(Boolean).join(", ") || "Location not recorded"}</p><div className="akebo-farm-card-meta"><span><Sprout size={13}/>{farm._count?.fields ?? 0} fields</span><span>{farm.areaHectare == null ? "Area not recorded" : farm.areaHectare + " ha"}</span></div></div></article>)}</div> : <div className="akebo-empty"><Tractor size={30}/><strong>No farms registered yet</strong><span>Add your first farm to start recording fields, crops, soil readings and harvests.</span><button className="akebo-primary" onClick={()=>setShowForm(true)}><Plus size={15}/> Register first farm</button></div>}
    </section>
    <footer className="akebo-page-foot">AKEBO AI Agriculture · Farm records are private to your account.</footer>
  </main>;
}

export default function FarmsPage() { return <AuthShell showWorkspace={false}><FarmsPageContent/></AuthShell>; }
