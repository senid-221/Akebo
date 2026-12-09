"use client";

import Link from "next/link";
import { useEffect, useState, FormEvent } from "react";
import { ArrowLeft, ExternalLink, MapPin, Plus, Sprout, Tractor } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm = { id: string; name: string; district: string | null; sector: string | null; village?: string | null; latitude?: number | null; longitude?: number | null; areaHectare: number | null; _count?: { fields: number } };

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
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsQualityMessage, setGpsQualityMessage] = useState("");
  const [updatingFarmId, setUpdatingFarmId] = useState<string | null>(null);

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
      const response = await fetch("/api/farms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, district: district || null, sector: sector || null, village: village || null, latitude, longitude, areaHectare: area ? Number(area) : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create farm.");
      setFarms(current => [{ ...data.farm, _count: { fields: 0 } }, ...current]);
      setName(""); setDistrict(""); setSector(""); setVillage(""); setArea(""); setLatitude(null); setLongitude(null); setGpsAccuracy(null); setGpsQualityMessage(""); setGpsError(""); setShowForm(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create farm."); }
    finally { setSaving(false); }
  }

  function captureFarmLocation() {
    setGpsError("");
    if (!navigator.geolocation) { setGpsError("This browser does not support GPS location."); return; }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(position => {
      setLatitude(position.coords.latitude);
      setLongitude(position.coords.longitude);
      setGpsAccuracy(position.coords.accuracy);
      setGpsQualityMessage(`GPS accuracy ±${Math.round(position.coords.accuracy)} m. For better accuracy, capture outdoors with a clear view of the sky.`);
      setGpsLoading(false);
    }, error => {
      setGpsLoading(false);
      setGpsError(error.code === error.PERMISSION_DENIED ? "Location permission was denied. Allow it in browser settings and try again." : "Could not get GPS location. Check location services and retry.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  function captureSavedFarmLocation(farm: Farm) {
    setGpsError("");
    if (!navigator.geolocation) { setGpsError("This browser does not support GPS location."); return; }
    setUpdatingFarmId(farm.id);
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const coordinates = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setGpsAccuracy(position.coords.accuracy);
        setGpsQualityMessage(`GPS accuracy ±${Math.round(position.coords.accuracy)} m. For better accuracy, capture outdoors with a clear view of the sky.`);
        const response = await fetch(`/api/farms/${farm.id}/location`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(coordinates),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not save farm GPS.");
        setFarms(current => current.map(item => item.id === farm.id ? { ...item, ...coordinates } : item));
      } catch (err) {
        setGpsError(err instanceof Error ? err.message : "Could not save farm GPS.");
      } finally { setUpdatingFarmId(null); }
    }, error => {
      setUpdatingFarmId(null);
      setGpsError(error.code === error.PERMISSION_DENIED ? "Location permission was denied. Allow it in browser settings and try again." : "Could not get GPS location. Check location services and retry.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  const totalArea = farms.reduce((sum, farm) => sum + (farm.areaHectare ?? 0), 0);
  const totalFields = farms.reduce((sum, farm) => sum + (farm._count?.fields ?? 0), 0);
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">FARM MANAGEMENT</div><h1>My farms & fields</h1></div><button className="akebo-primary" onClick={() => setShowForm(value => !value)}><Plus size={16}/> Add farm</button></header>
    <section className="akebo-metrics"><article><span>Registered farms</span><strong>{loading ? "—" : farms.length}</strong></article><article><span>Total fields</span><strong>{loading ? "—" : totalFields}</strong></article><article><span>Recorded area</span><strong>{loading ? "—" : totalArea.toLocaleString(undefined,{maximumFractionDigits:2}) + " ha"}</strong></article></section>
    {showForm && <form className="akebo-form" onSubmit={createFarm}><h2>Register a farm</h2><div className="akebo-form-grid"><label>Farm name<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Umurima w'iwacu"/></label><label>District<input value={district} onChange={e=>setDistrict(e.target.value)} maxLength={100} placeholder="District"/></label><label>Sector<input value={sector} onChange={e=>setSector(e.target.value)} maxLength={100} placeholder="Sector"/></label><label>Village<input value={village} onChange={e=>setVillage(e.target.value)} maxLength={100} placeholder="Village"/></label><label>Area (hectares)<input type="number" min="0.01" step="0.01" value={area} onChange={e=>setArea(e.target.value)} placeholder="Optional"/></label></div><div className="akebo-gps-capture"><div><strong><MapPin size={14}/> Farm GPS coordinates</strong><span>{latitude !== null && longitude !== null ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}${gpsAccuracy !== null ? ` · accuracy ±${Math.round(gpsAccuracy)} m` : ""}` : "Optional — capture location at the farm"}</span></div><button type="button" className="akebo-secondary" onClick={captureFarmLocation} disabled={gpsLoading}>{gpsLoading ? "Getting GPS…" : latitude !== null ? "Update GPS" : "Capture farm GPS"}</button></div>{gpsError && <p className="akebo-error" role="alert">{gpsError}</p>}<div className="akebo-form-actions"><button type="button" className="akebo-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="akebo-primary" disabled={saving}>{saving ? "Saving…" : "Save farm"}</button></div></form>}
    {error && <p className="akebo-error" role="alert">{error}</p>}
    {gpsQualityMessage && <p className="weather-location-message" role="status">{gpsQualityMessage}</p>}
    <section className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Farm register</h2></div><button className="akebo-secondary" onClick={()=>void loadFarms()}>Refresh</button></div>
      {loading ? <div className="akebo-empty">Loading farm records…</div> : farms.length ? <div className="akebo-farm-grid">{farms.map(farm=><article className="akebo-farm-card" key={farm.id}><div className="akebo-farm-card-icon"><Tractor size={19}/></div><div className="akebo-farm-card-body"><h3>{farm.name}</h3><p><MapPin size={13}/>{[farm.village,farm.sector,farm.district].filter(Boolean).join(", ") || "Location not recorded"}</p><div className="akebo-farm-card-meta"><span><Sprout size={13}/>{farm._count?.fields ?? 0} fields</span><span>{farm.areaHectare == null ? "Area not recorded" : farm.areaHectare + " ha"}</span></div><div className="akebo-farm-gps-row"><span>{farm.latitude != null && farm.longitude != null ? "Farm GPS saved" : "Farm GPS not saved"}</span><div className="akebo-farm-gps-actions">{farm.latitude != null && farm.longitude != null && <a className="akebo-secondary" href={`https://www.google.com/maps?q=${farm.latitude},${farm.longitude}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={13}/> View map</a>}<button type="button" className="akebo-secondary" onClick={()=>captureSavedFarmLocation(farm)} disabled={updatingFarmId !== null}>{updatingFarmId === farm.id ? "Saving GPS…" : farm.latitude != null ? "Update GPS" : "Capture GPS"}</button></div></div></div></article>)}</div> : <div className="akebo-empty"><Tractor size={30}/><strong>No farms registered yet</strong><span>Add your first farm to start recording fields, crops, soil readings and harvests.</span><button className="akebo-primary" onClick={()=>setShowForm(true)}><Plus size={15}/> Register first farm</button></div>}
    </section>
    <footer className="akebo-page-foot">Farm records are private to your account.</footer>
  </main>;
}

export default function FarmsPage() { return <AuthShell showWorkspace={false}><FarmsPageContent/></AuthShell>; }
