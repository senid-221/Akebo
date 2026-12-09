"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CloudRain, CloudSun, Droplets, RefreshCw, Thermometer, Wind } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm = { id: string; name: string; district: string | null };
type Day = { date: string; rainfallMm: number|null; rainProbabilityPercent: number|null; temperatureMaxC: number|null; temperatureMinC: number|null; windMaxKmh: number|null };
type Current = { time:string; temperature_2m:number|null; relative_humidity_2m:number|null; apparent_temperature:number|null; precipitation:number|null; rain:number|null; showers:number|null; weather_code:number|null; wind_speed_10m:number|null; wind_direction_10m:number|null };
type Hour = { time:string; temperatureC:number|null; rainProbabilityPercent:number|null; rainfallMm:number|null; weatherCode:number|null };
type Forecast = { farm:Farm; location:{label:string; source?:string; estimatedDistrict?:string|null; districtMatch?:boolean|null; nearestDistrictDistanceKm?:number|null}; provider:string; providerUrl:string; generatedAt:string; fetchedAt:string; timezone:string; units:Record<string,string>; current:Current; hourly:Hour[]; days:Day[]; limitation:string };

function condition(code:number|null) {
 if(code===null)return "Conditions unavailable";
 if(code===0)return "Clear sky";
 if([1,2,3].includes(code))return "Mainly clear / cloudy";
 if([45,48].includes(code))return "Fog";
 if([51,53,55,56,57].includes(code))return "Drizzle";
 if([61,63,65,66,67].includes(code))return "Rain";
 if([71,73,75,77].includes(code))return "Snow / ice";
 if([80,81,82].includes(code))return "Rain showers";
 if([85,86].includes(code))return "Snow showers";
 if([95,96,99].includes(code))return "Thunderstorm";
 return "Weather conditions";
}
function WeatherContent() {
 const [farms,setFarms]=useState<Farm[]>([]);
 const [farmId,setFarmId]=useState("");
 const [forecast,setForecast]=useState<Forecast|null>(null);
 const [loading,setLoading]=useState(true);
 const [farmsLoading,setFarmsLoading]=useState(true);
 const [error,setError]=useState("");
 const [refreshing,setRefreshing]=useState(false);
 const [deviceLocation,setDeviceLocation]=useState<{latitude:number;longitude:number}|null>(null);
 const [locationMessage,setLocationMessage]=useState("");
 useEffect(()=>{
   let active=true;
   fetch("/api/farms",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load farms.");return d.farms??[];})
    .then((items:Farm[])=>{if(!active)return;setFarms(items);const first=items.find(x=>x.district);if(first)setFarmId(first.id);})
    .catch(e=>{if(active)setError(e instanceof Error?e.message:"Could not load farms.");})
    .finally(()=>{if(active)setFarmsLoading(false);});
   return ()=>{active=false;};
 },[]);
 async function load(id:string,manual=false,coords=deviceLocation) {
   if(!id){setForecast(null);setLoading(false);return;}
   if(manual)setRefreshing(true);else setLoading(true);
   setError("");
   try{
     const query=coords? `?latitude=${encodeURIComponent(coords.latitude)}&longitude=${encodeURIComponent(coords.longitude)}` : "";
     const r=await fetch(`/api/farms/${id}/weather${query}`,{cache:"no-store"});
     const d=await r.json();
     if(!r.ok)throw new Error(d.error||"Could not load live weather.");
     setForecast(d);
   }catch(e){setForecast(null);setError(e instanceof Error?e.message:"Could not load live weather.");}
   finally{setLoading(false);setRefreshing(false);}
 }
 useEffect(()=>{if(farmId)void load(farmId);},[farmId]);
 useEffect(()=>{if(!farmId)return;const timer=window.setInterval(()=>void load(farmId,true),10*60*1000);return()=>window.clearInterval(timer);},[farmId,deviceLocation]);
 function useFarmLocation(){
  setDeviceLocation(null);
  setLocationMessage("Weather will use saved farm GPS, or the district centre if no farm GPS is saved.");
  if(farmId)void load(farmId,true,null);
 }
 function useMyLocation(){
  if(!navigator.geolocation){setLocationMessage("This device does not support location.");return;}
  setLocationMessage("Getting your location…");
  navigator.geolocation.getCurrentPosition(pos=>{const coords={latitude:pos.coords.latitude,longitude:pos.coords.longitude};setDeviceLocation(coords);setLocationMessage("Weather will use your current device location.");if(farmId)void load(farmId,true,coords);},err=>{setLocationMessage(err.code===1?"Location permission denied. Allow location in your browser settings.":"Could not get your location. Check GPS and try again.");},{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
 }
 const fmt=(v:number|null,suffix:string)=>v===null?"—":`${Math.round(v*10)/10}${suffix}`;
 return <main className="akebo-page">
  <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">LIVE WEATHER</div><h1>Weather & forecast</h1></div><div className="akebo-page-symbol"><CloudSun size={22}/></div></header>
  <section className="akebo-farm-panel weather-selector"><label>Choose farm<select value={farmId} onChange={e=>setFarmId(e.target.value)} disabled={farmsLoading||!farms.length}><option value="">Select a farm</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}{f.district? ` · ${f.district}`:" · District missing"}</option>)}</select></label><div className="weather-actions"><button className="akebo-secondary" disabled={!farmId||refreshing||loading} onClick={()=>void load(farmId,true)}><RefreshCw size={14}/>{refreshing?"Updating…":"Refresh weather"}</button><button className="akebo-primary" disabled={!farmId||refreshing} onClick={useMyLocation}>Use my location</button><button className="akebo-secondary" disabled={!farmId||refreshing} onClick={useFarmLocation}>Use farm location</button></div></section>{locationMessage&&<p className="weather-location-message" role="status">{locationMessage}</p>}
  {error&&<p className="akebo-error" role="alert">{error}</p>}
  {farmsLoading||loading?<section className="akebo-farm-panel"><div className="akebo-empty">Loading live weather…</div></section>:forecast?<>
   <section className="weather-summary"><div><span>Forecast location</span><strong>{forecast.location.label}</strong><small>{forecast.farm.name}{forecast.farm.district?`, ${forecast.farm.district}`:""}</small><small className="weather-location-source">Location source: {forecast.location.source==="DEVICE_GPS"?"Device GPS":forecast.location.source==="FARM_GPS"?"Saved farm GPS":"District centre"}</small></div><div><span>Provider update time</span><strong>{new Date(forecast.generatedAt).toLocaleString("en-RW",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Kigali"})}</strong><small>Local time · Auto-refresh every 10 minutes</small></div><div><span>Nearest district estimate</span><strong>{forecast.location.estimatedDistrict||"Not available"}</strong><small>{forecast.location.districtMatch===null||forecast.location.districtMatch===undefined?"District comparison unavailable":forecast.location.districtMatch?"Nearest estimate matches farm district":"Nearest estimate differs from farm district"}{forecast.location.nearestDistrictDistanceKm!=null? ` · ${forecast.location.nearestDistrictDistanceKm} km from district centre`:""}</small></div></section>
   <section className="weather-live-card"><div className="weather-live-main"><CloudSun size={34}/><div><span>Current conditions</span><strong>{fmt(forecast.current.temperature_2m,"°C")}</strong><b>{condition(forecast.current.weather_code)}</b></div></div><div className="weather-live-stats"><div><Thermometer size={15}/><span>Feels like</span><strong>{fmt(forecast.current.apparent_temperature,"°C")}</strong></div><div><Droplets size={15}/><span>Humidity</span><strong>{fmt(forecast.current.relative_humidity_2m,"%")}</strong></div><div><CloudRain size={15}/><span>Rain now</span><strong>{fmt(forecast.current.precipitation," mm")}</strong></div><div><Wind size={15}/><span>Wind</span><strong>{fmt(forecast.current.wind_speed_10m," km/h")}</strong></div></div></section>
   <section className="weather-hourly"><div className="weather-section-title">Next 24 hours</div><div className="weather-hourly-strip">{forecast.hourly.map(hour=><article className="weather-hour" key={hour.time}><span>{new Date(hour.time).toLocaleTimeString("en-RW",{hour:"2-digit",minute:"2-digit",timeZone:"Africa/Kigali"})}</span><CloudSun size={19}/><strong>{fmt(hour.temperatureC,"°")}</strong><small><Droplets size={12}/>{fmt(hour.rainProbabilityPercent,"%")}</small></article>)}</div></section>
   <section className="weather-hourly"><div className="weather-section-title">7-day forecast</div><div className="weather-days">{forecast.days.map(day=><article className="weather-day" key={day.date}><div className="weather-date">{new Date(day.date+"T12:00:00+02:00").toLocaleDateString("en",{weekday:"short",day:"numeric",month:"short"})}</div><CloudSun size={23}/><strong className="weather-temp">{fmt(day.temperatureMaxC,"°")} / {fmt(day.temperatureMinC,"°")}</strong><div className="weather-detail"><Droplets size={13}/>{fmt(day.rainfallMm," mm")}</div><div className="weather-detail"><CloudRain size={13}/>{fmt(day.rainProbabilityPercent,"%")}</div><div className="weather-detail"><Wind size={13}/>{fmt(day.windMaxKmh," km/h")}</div></article>)}</div></section>
   <section className="weather-note"><Thermometer size={16}/><span>{forecast.limitation}</span></section>
   <div className="weather-source">Source: <a href={forecast.providerUrl} target="_blank" rel="noopener noreferrer">Open-Meteo</a> · Last fetched {new Date(forecast.fetchedAt).toLocaleTimeString("en-RW",{hour:"2-digit",minute:"2-digit",timeZone:"Africa/Kigali"})} · {forecast.timezone}</div>
  </>:<section className="akebo-farm-panel"><div className="akebo-empty"><CloudSun size={30}/><strong>{farms.length?"No farm with a supported district":"Register a farm first"}</strong><span>{farms.length?"Choose a farm with its district recorded, or update the farm location before requesting a forecast.":"Add a farm and its district to access the weather outlook."}</span><Link href="/farms" className="akebo-primary">Open farm register</Link></div></section>}
  <footer className="akebo-page-foot">Weather models update periodically. Use field observations and local advisories for operational decisions.</footer>
 </main>;
}
export default function WeatherPage(){return <AuthShell showWorkspace={false}><WeatherContent/></AuthShell>;}
