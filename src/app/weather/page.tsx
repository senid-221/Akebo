"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CloudRain, CloudSun, Droplets, RefreshCw, Thermometer, Wind } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm = { id: string; name: string; district: string | null };
type Day = { date: string; rainfallMm: number|null; rainProbabilityPercent: number|null; temperatureMaxC: number|null; temperatureMinC: number|null; windMaxKmh: number|null };
type Forecast = { farm: Farm; location: {label:string}; provider:string; providerUrl:string; generatedAt:string; timezone:string; units:Record<string,string>; days:Day[]; limitation:string };

function WeatherContent() {
 const [farms,setFarms]=useState<Farm[]>([]);
 const [farmId,setFarmId]=useState("");
 const [forecast,setForecast]=useState<Forecast|null>(null);
 const [loading,setLoading]=useState(true);
 const [farmsLoading,setFarmsLoading]=useState(true);
 const [error,setError]=useState("");
 const [refreshing,setRefreshing]=useState(false);
 useEffect(()=>{
   let active=true;
   fetch("/api/farms",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load farms.");return d.farms??[];})
    .then((items:Farm[])=>{if(!active)return;setFarms(items);const first=items.find(x=>x.district);if(first)setFarmId(first.id);})
    .catch(e=>{if(active)setError(e instanceof Error?e.message:"Could not load farms.");})
    .finally(()=>{if(active)setFarmsLoading(false);});
   return ()=>{active=false;};
 },[]);
 async function load(id:string,manual=false) {
   if(!id){setForecast(null);setLoading(false);return;}
   if(manual)setRefreshing(true);else setLoading(true);
   setError("");
   try{
     const r=await fetch(`/api/farms/${id}/weather`,{cache:"no-store"});
     const d=await r.json();
     if(!r.ok)throw new Error(d.error||"Could not load forecast.");
     setForecast(d);
   }catch(e){setForecast(null);setError(e instanceof Error?e.message:"Could not load forecast.");}
   finally{setLoading(false);setRefreshing(false);}
 }
 useEffect(()=>{if(farmId)void load(farmId);},[farmId]);
 const fmt=(v:number|null,suffix:string)=>v===null?"—":`${Math.round(v*10)/10}${suffix}`;
 return <main className="akebo-page">
  <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">WEATHER & CLIMATE INTELLIGENCE</div><h1>Weather forecast</h1><p>Seven-day district-centre outlook for farms with a recorded Rwanda district.</p></div><div className="akebo-page-symbol"><CloudSun size={22}/></div></header>
  <section className="akebo-farm-panel weather-selector"><label>Choose farm<select value={farmId} onChange={e=>setFarmId(e.target.value)} disabled={farmsLoading||!farms.length}><option value="">Select a farm</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}{f.district?` · ${f.district}`:" · District missing"}</option>)}</select></label><button className="akebo-secondary" disabled={!farmId||refreshing||loading} onClick={()=>void load(farmId,true)}><RefreshCw size={14}/>{refreshing?"Refreshing…":"Refresh forecast"}</button></section>
  {error&&<p className="akebo-error" role="alert">{error}</p>}
  {farmsLoading||loading?<section className="akebo-farm-panel"><div className="akebo-empty">Loading weather forecast…</div></section>:forecast?<>
   <section className="weather-summary"><div><span>Forecast location</span><strong>{forecast.location.label}</strong><small>{forecast.farm.name}{forecast.farm.district?`, ${forecast.farm.district}`:""}</small></div><div><span>Data provider</span><strong>{forecast.provider}</strong><small>Generated {new Date(forecast.generatedAt).toLocaleString("en-RW",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Kigali"})} · Kigali time</small></div></section>
   <section className="weather-days">{forecast.days.map(day=><article className="weather-day" key={day.date}><div className="weather-date">{new Date(day.date+"T12:00:00+02:00").toLocaleDateString("en",{weekday:"short",day:"numeric",month:"short"})}</div><CloudSun size={23}/><strong className="weather-temp">{fmt(day.temperatureMaxC,"°")} / {fmt(day.temperatureMinC,"°")}</strong><div className="weather-detail"><Droplets size={13}/>{fmt(day.rainfallMm," mm")}</div><div className="weather-detail"><CloudRain size={13}/>{fmt(day.rainProbabilityPercent,"%")}</div><div className="weather-detail"><Wind size={13}/>{fmt(day.windMaxKmh," km/h")}</div></article>)}</section>
   <section className="weather-note"><Thermometer size={16}/><span>{forecast.limitation}</span></section>
   <div className="weather-source">Source: <a href={forecast.providerUrl} target="_blank" rel="noopener noreferrer">Open-Meteo documentation</a> · Timezone: {forecast.timezone} · Units: {forecast.units.rainfall}, {forecast.units.temperature}, {forecast.units.wind}</div>
  </>:<section className="akebo-farm-panel"><div className="akebo-empty"><CloudSun size={30}/><strong>{farms.length?"No farm with a supported district":"Register a farm first"}</strong><span>{farms.length?"Choose a farm with its district recorded, or update the farm location before requesting a forecast.":"Add a farm and its district to access the weather outlook."}</span><Link href="/farms" className="akebo-primary">Open farm register</Link></div></section>}
  <footer className="akebo-page-foot">Weather information supports planning but is not a guarantee of conditions at the field. Confirm important decisions with local observations and official advisories.</footer>
 </main>;
}
export default function WeatherPage(){return <AuthShell showWorkspace={false}><WeatherContent/></AuthShell>;}
