"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Copy, Plus, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { SensorCalibrationPanel } from "@/components/sensor-calibration-panel";

type Reading = {
  measuredAt: string; ph: number | null;
  nitrogen: number | null; nitrogenUnit: string | null;
  phosphorus: number | null; phosphorusUnit: string | null;
  potassium: number | null; potassiumUnit: string | null;
  moisture: number | null; moistureUnit: string | null;
  temperature: number | null; temperatureUnit: string | null;
  ec: number | null; ecUnit: string | null;
  calibrationStatus: string | null; measurementMethod: string | null;
};
type Device = { id: string; name: string; provider: string; model: string | null; serialNumber: string | null;
  lastSeenAt: string | null; status: "LIVE" | "STALE"; ageSeconds: number | null; reading: Reading | null };

export function SoilLiveMonitor({ fieldId, inspectorMode = false }: { fieldId: string; inspectorMode?: boolean }) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [model, setModel] = useState("");
  const [provider, setProvider] = useState("CUSTOM_IOT");
  const [saving, setSaving] = useState(false);
  const [token, setToken] = useState("");
  const [ingestUrl, setIngestUrl] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-sensors/readings?minutes=1440`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load live sensor readings.");
      setDevices(result.devices ?? []);
      setMessage("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load sensors."); }
    finally { setLoading(false); }
  }, [fieldId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const addDevice = async () => {
    if (name.trim().length < 2) return;
    setSaving(true); setMessage(""); setToken("");
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-sensors`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), provider, model: model.trim() || null }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not register sensor.");
      setToken(result.apiToken); setIngestUrl(result.ingestUrl);
      setName(""); setModel("");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not register sensor."); }
    finally { setSaving(false); }
  };

  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setMessage("Copied."); }
    catch { setMessage("Copy is unavailable. Select and copy the value manually."); }
  };
  const ageLabel = (seconds: number | null) => seconds === null ? "No reading" : seconds < 60 ? `${seconds}s ago` : `${Math.floor(seconds / 60)}m ago`;
  const format = (value: number | null, unit: string | null, suffix = "") => value === null ? "—" : `${value} ${unit || suffix}`.trim();

  const liveDevice = devices.find(device => device.status === "LIVE" && device.reading);
  const registered = devices.length > 0;
  const calibrationReports = devices.map(device => device.reading?.calibrationStatus).filter(Boolean);
  const reportedCalibration = calibrationReports[0] || "Not reported by device";

  return <section className="soil-live-monitor">
    {!inspectorMode && <details className="soil-sensor-connect soil-install-wizard" open>
      <summary><Plus size={13}/> Sensor installation wizard · {registered ? "Device registered" : "Start setup"}</summary>
      <div className="soil-intelligence-note">Follow these steps when installing an ESP32-S3 / SIM7670G node and an RS485 soil probe. AKEBO cannot remotely test physical wiring, modem signal, or probe calibration; those checks must be confirmed at the device.</div>
      <ol className="soil-install-steps">
        <li><strong>1. Prepare the hardware</strong><span>Connect the soil probe to the RS485 adapter, check power and antenna, and confirm the modem has a 4G data connection. Use the exact pinout and Modbus register map from your board and sensor manuals.</span><small>Physical check — not verified by this website</small></li>
        <li><strong>2. Register this field device</strong><span>Enter a device name and model below. AKEBO will create a device record linked to this field.</span><small>{registered ? `${devices.length} device(s) registered for this field` : "Waiting for device registration"}</small></li>
        <li><strong>3. Configure the node securely</strong><span>Copy the one-time API token after registration and place it in the node&apos;s private configuration. Do not share it or commit it to GitHub.</span><small>{token ? "A new token is displayed below — copy it now" : "A token is shown only immediately after registration"}</small></li>
        <li><strong>4. Confirm the first real reading</strong><span>Power the node and wait for it to post a measurement. Refreshing this page does not create readings.</span><small>{liveDevice ? `Reading received ${ageLabel(liveDevice.ageSeconds)}` : "No live reading confirmed yet"}</small></li>
        <li><strong>5. Review calibration evidence</strong><span>Compare the probe with an appropriate reference method and record the method and result. A device-reported calibration label is metadata, not independent verification.</span><small>Device-reported status: {reportedCalibration}</small></li>
      </ol>
      <div className="soil-intelligence-note">Do not enter guessed Modbus addresses, register scales, UART pins, or N/P/K units. Low-cost NPK probes provide indicative readings and should not replace a laboratory soil test for fertilizer decisions.</div>
    </details>}
    <div className="soil-field-title"><strong><Activity size={14}/> Live sensor readings</strong><button type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh live sensor readings"><RefreshCw size={13}/></button></div>
    <p className="soil-intelligence-note">Readings come directly from a registered field device. The dashboard refreshes every 20 seconds; a reading is marked live only when received within 5 minutes.</p>
    {devices.length === 0 && <p className="soil-message">No sensor connected to this field yet.</p>}
    {devices.map(device => <article className="soil-live-device" key={device.id}>
      <div className="soil-field-title"><strong>{device.name}</strong><span>{device.status === "LIVE" ? <><Wifi size={12}/> Live</> : <><WifiOff size={12}/> Stale</>} · {ageLabel(device.ageSeconds)}</span></div>
      {device.reading ? <>
        <div className="soil-live-values">
          <div><small>pH</small><strong>{format(device.reading.ph, null)}</strong></div>
          <div><small>Nitrogen (N)</small><strong>{format(device.reading.nitrogen, device.reading.nitrogenUnit)}</strong></div>
          <div><small>Phosphorus (P)</small><strong>{format(device.reading.phosphorus, device.reading.phosphorusUnit)}</strong></div>
          <div><small>Potassium (K)</small><strong>{format(device.reading.potassium, device.reading.potassiumUnit)}</strong></div>
          <div><small>Moisture</small><strong>{format(device.reading.moisture, device.reading.moistureUnit)}</strong></div>
          <div><small>Soil temperature</small><strong>{format(device.reading.temperature, device.reading.temperatureUnit)}</strong></div>
          <div><small>EC</small><strong>{format(device.reading.ec, device.reading.ecUnit)}</strong></div>
        </div>
        <small>Measured: {new Date(device.reading.measuredAt).toLocaleString("en-RW")} · Calibration: {device.reading.calibrationStatus || "Not specified"} · Method: {device.reading.measurementMethod || "Not specified"}</small>
      </> : <p className="soil-message">No readings received in the last 24 hours.</p>}
      <SensorCalibrationPanel fieldId={fieldId} deviceId={device.id}/>
    </article>)}
    {!inspectorMode && <details className="soil-sensor-connect">
      <summary><Plus size={13}/> Connect a soil sensor / API</summary>
      <div className="soil-form-grid">
        <label>Device name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Field 1 sensor"/></label>
        <label>Provider<select value={provider} onChange={e => setProvider(e.target.value)}><option value="CUSTOM_IOT">Custom ESP32 / HTTP</option><option value="PLANTAE">Plantae (API integration)</option><option value="THINGSPEAK">ThingSpeak bridge</option><option value="OTHER">Other provider</option></select></label>
        <label>Sensor model (optional)<input value={model} onChange={e => setModel(e.target.value)} placeholder="RS485 NPK + pH"/></label>
      </div>
      <button className="soil-save" type="button" disabled={saving || name.trim().length < 2} onClick={() => void addDevice()}>{saving ? "Registering…" : "Register device"}</button>
      {token && <div className="soil-token-box">
        <strong>Device token — copy now; it is shown only once</strong>
        <code>{token}</code><button type="button" onClick={() => void copy(token)}><Copy size={12}/> Copy token</button>
        <small>POST {ingestUrl} with Authorization: Bearer YOUR_TOKEN. Send JSON with measuredAt (ISO timestamp), pH, nitrogen, phosphorus, potassium and each N/P/K unit.</small>
      </div>}
    </details>}
    {message && <p className="soil-message" role="status">{message}</p>}
  </section>;
}
