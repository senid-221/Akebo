"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowLeft, RefreshCw, ShieldCheck, Wifi, WifiOff } from "lucide-react";

type Sensor = {
  id: string; name: string; provider: string; model: string | null; serialNumber: string | null;
  status: string; lastSeenAt: string | null; createdAt: string; _count: { readings: number };
  field: { id: string; name: string; farm: { id: string; name: string; district: string | null; owner: { id: string; name: string; email: string } | null } };
  readings: Array<{ measuredAt: string; ph: number | null; nitrogen: number | null; nitrogenUnit: string | null; phosphorus: number | null; phosphorusUnit: string | null; potassium: number | null; potassiumUnit: string | null; moisture: number | null; moistureUnit: string | null; temperature: number | null; temperatureUnit: string | null; ec: number | null; ecUnit: string | null; calibrationStatus: string | null; measurementMethod: string | null }>;
};
type Summary = { devices: number; active: number; live: number; readings: number };

export function AdminSoilSensors({ adminEmail }: { adminEmail: string }) {
  const [devices, setDevices] = useState<Sensor[]>([]);
  const [summary, setSummary] = useState<Summary>({ devices: 0, active: 0, live: 0, readings: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/admin/soil-sensors", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load sensors.");
      setDevices(data.devices ?? []);
      setSummary(data.summary ?? { devices: 0, active: 0, live: 0, readings: 0 });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load sensors.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function setStatus(deviceId: string, status: "ACTIVE" | "DISABLED") {
    setBusyId(deviceId); setError("");
    try {
      const response = await fetch("/api/admin/soil-sensors", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update device.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update device.");
    } finally { setBusyId(""); }
  }

  const age = (date: string | null) => {
    if (!date) return "Never connected";
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
    return minutes < 1 ? "Just now" : minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
  };
  const value = (v: number | null, unit: string | null) => v === null ? "—" : `${v} ${unit || ""}`.trim();

  return <main className="akebo-admin-page">
    <header className="akebo-admin-header">
      <Link href="/" className="akebo-admin-back"><ArrowLeft size={15}/> AKEBO workspace</Link>
      <div><span className="akebo-admin-eyebrow">DEVICE OPERATIONS</span><h1>Soil sensor management</h1><p>Monitor registered field devices and control their access to the ingestion API.</p></div>
      <div className="akebo-admin-account"><ShieldCheck size={14}/> {adminEmail}</div>
    </header>
    <section className="akebo-admin-stats">
      <div><small>Registered devices</small><strong>{summary.devices}</strong></div>
      <div><small>Active devices</small><strong>{summary.active}</strong></div>
      <div><small>Live (last 5 min)</small><strong>{summary.live}</strong></div>
      <div><small>Total readings</small><strong>{summary.readings.toLocaleString()}</strong></div>
    </section>
    <div className="akebo-admin-toolbar"><span>{devices.length} devices shown · maximum 500</span><button type="button" onClick={() => void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
    {error && <div className="akebo-admin-error" role="alert">{error}</div>}
    {loading ? <div className="akebo-admin-empty">Loading device records…</div> : devices.length === 0 ? <div className="akebo-admin-empty">No soil sensor devices have been registered yet. Farmers can register devices from the Soil Intelligence panel on a field.</div> :
      <section className="akebo-admin-device-list">{devices.map(device => {
        const reading = device.readings[0];
        const live = Boolean(device.lastSeenAt && Date.now() - new Date(device.lastSeenAt).getTime() <= 5 * 60 * 1000);
        return <article className="akebo-admin-device" key={device.id}>
          <div className="akebo-admin-device-top">
            <div><h2>{device.name}</h2><p>{device.model || "Model not recorded"}{device.serialNumber ? ` · SN ${device.serialNumber}` : ""}</p></div>
            <span className={live ? "akebo-admin-status live" : "akebo-admin-status"}>{live ? <Wifi size={12}/> : <WifiOff size={12}/>} {live ? "LIVE" : "STALE"}</span>
          </div>
          <div className="akebo-admin-meta"><span><b>Farm:</b> {device.field.farm.name}</span><span><b>Field:</b> {device.field.name}</span><span><b>District:</b> {device.field.farm.district || "Not recorded"}</span><span><b>Farmer:</b> {device.field.farm.owner?.name || "Unknown"} ({device.field.farm.owner?.email || "no account"})</span><span><b>Provider:</b> {device.provider}</span><span><b>Last contact:</b> {age(device.lastSeenAt)}</span><span><b>Readings:</b> {device._count.readings}</span></div>
          {reading ? <div className="akebo-admin-reading">
            <div><small>pH</small><strong>{value(reading.ph, null)}</strong></div>
            <div><small>N</small><strong>{value(reading.nitrogen, reading.nitrogenUnit)}</strong></div>
            <div><small>P</small><strong>{value(reading.phosphorus, reading.phosphorusUnit)}</strong></div>
            <div><small>K</small><strong>{value(reading.potassium, reading.potassiumUnit)}</strong></div>
            <div><small>Moisture</small><strong>{value(reading.moisture, reading.moistureUnit)}</strong></div>
            <div><small>Temp</small><strong>{value(reading.temperature, reading.temperatureUnit)}</strong></div>
            <div><small>EC</small><strong>{value(reading.ec, reading.ecUnit)}</strong></div>
          </div> : <p className="akebo-admin-no-reading">No readings have been received.</p>}
          <div className="akebo-admin-device-footer"><span><Activity size={13}/> {device._count.readings} readings · {reading ? new Date(reading.measuredAt).toLocaleString() : "Awaiting first reading"} · {reading?.calibrationStatus || "Calibration unknown"}</span>
            <button type="button" disabled={busyId === device.id} onClick={() => void setStatus(device.id, device.status === "ACTIVE" ? "DISABLED" : "ACTIVE")}>{busyId === device.id ? "Saving…" : device.status === "ACTIVE" ? "Disable device" : "Reactivate device"}</button>
          </div>
        </article>;
      })}</section>}
  </main>;
}
