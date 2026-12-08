"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, RefreshCw } from "lucide-react";

type Calibration = {
  id: string; parameter: string; sensorValue: number; referenceValue: number; unit: string;
  referenceMethod: string; observedAt: string; notes: string | null;
  absoluteDifference: number; percentageDifference: number | null;
  verification: string;
};
type Diagnostics = {
  connection: string; lastSeenAt: string | null; lastSeenAgeSeconds: number | null;
  readingCount: number; latestReadingAt: string | null; firstReadingAt: string | null;
  calibrationRecordCount: number; calibrationEvidence: string; faultCount: number;
};
type Fault = { code: string; severity: "WARNING" | "INFO"; message: string };
type AlertRecord = { id: string; code: string; severity: string; message: string; status: string; occurrences: number; firstSeenAt: string; lastSeenAt: string; resolvedAt: string | null };
type Draft = {
  parameter: string; sensorValue: string; referenceValue: string; unit: string;
  referenceMethod: string; observedAt: string; notes: string;
};
const freshDraft = (): Draft => ({
  parameter: "PH", sensorValue: "", referenceValue: "", unit: "pH",
  referenceMethod: "", observedAt: new Date().toISOString().slice(0, 16), notes: "",
});
const formatDate = (value: string | null) => value ? new Date(value).toLocaleString("en-RW") : "Not available";

export function SensorCalibrationPanel({ fieldId, deviceId }: { fieldId: string; deviceId: string }) {
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null);
  const [records, setRecords] = useState<Calibration[]>([]);
  const [faults, setFaults] = useState<Fault[]>([]);
  const [alertHistory, setAlertHistory] = useState<AlertRecord[]>([]);
  const [draft, setDraft] = useState<Draft>(freshDraft);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-sensors/${deviceId}/calibrations`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load sensor diagnostics.");
      setDiagnostics(result.diagnostics);
      setRecords(result.calibrations ?? []);
      setFaults(result.faults ?? []);
      setAlertHistory(result.alertHistory ?? []);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load diagnostics.");
    } finally { setLoading(false); }
  }, [fieldId, deviceId]);

  useEffect(() => { void load(); }, [load]);

  const update = (key: keyof Draft, value: string) => setDraft(current => ({ ...current, [key]: value }));
  const save = async () => {
    if (!draft.referenceMethod.trim() || draft.sensorValue.trim() === "" || draft.referenceValue.trim() === "") {
      setMessage("Enter both values and the reference method.");
      return;
    }
    setSaving(true); setMessage("");
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-sensors/${deviceId}/calibrations`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parameter: draft.parameter, sensorValue: Number(draft.sensorValue), referenceValue: Number(draft.referenceValue),
          unit: draft.unit, referenceMethod: draft.referenceMethod.trim(),
          observedAt: new Date(draft.observedAt).toISOString(), notes: draft.notes.trim() || null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save reference comparison.");
      setDraft(freshDraft());
      setMessage("Reference comparison recorded. It has not been independently verified.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save reference comparison.");
    } finally { setSaving(false); }
  };

  return <details className="soil-sensor-connect soil-calibration-panel">
    <summary><ClipboardCheck size={13}/> Calibration history &amp; diagnostics</summary>
    <div className="soil-calibration-content">
      <div className="soil-field-title"><strong>Device diagnostics</strong><button type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh sensor diagnostics"><RefreshCw size={13}/></button></div>
      {loading && <p className="soil-message">Loading diagnostics…</p>}
      {diagnostics && <div className="soil-live-values">
        <div><small>Connection</small><strong>{diagnostics.connection.replaceAll("_", " ")}</strong></div>
        <div><small>Last contact</small><strong>{diagnostics.lastSeenAgeSeconds === null ? "Never" : diagnostics.lastSeenAgeSeconds < 60 ? `${diagnostics.lastSeenAgeSeconds}s ago` : `${Math.floor(diagnostics.lastSeenAgeSeconds / 60)}m ago`}</strong></div>
        <div><small>Total readings</small><strong>{diagnostics.readingCount}</strong></div>
        <div><small>Latest reading</small><strong>{formatDate(diagnostics.latestReadingAt)}</strong></div>
        <div><small>First reading</small><strong>{formatDate(diagnostics.firstReadingAt)}</strong></div>
        <div><small>Reference records</small><strong>{diagnostics.calibrationRecordCount}</strong></div>
        <div><small>Detected issues</small><strong>{diagnostics.faultCount}</strong></div>
      </div>}
      <p className="soil-intelligence-note">Diagnostics are based on records received by AKEBO. A recent heartbeat does not prove the probe is accurate or that 4G/RS485 hardware is fault-free.</p>
      <div className="soil-fault-list" aria-live="polite">
        <strong>Automatic fault screening</strong>
        {faults.length ? faults.map(fault => <div className="soil-fault-item" key={fault.code}>
          <span>{fault.severity === "WARNING" ? "Warning" : "Info"} · {fault.code.replaceAll("_", " ")}</span>
          <p>{fault.message}</p>
        </div>) : <p>No fault patterns detected in the available records. This does not certify sensor accuracy or hardware health.</p>}
      </div>
      <div className="soil-alert-history">
        <strong>Alert history</strong>
        {alertHistory.length ? alertHistory.map(alert => <div key={alert.id}>
          <span className={alert.status === "OPEN" ? "open" : "resolved"}>{alert.status}</span>
          <b>{alert.code.replaceAll("_", " ")}</b>
          <p>{alert.message}</p>
          <small>First: {formatDate(alert.firstSeenAt)} · Last: {formatDate(alert.lastSeenAt)} · Seen {alert.occurrences} times{alert.resolvedAt ? ` · Resolved: ${formatDate(alert.resolvedAt)}` : ""}</small>
        </div>) : <p>No sensor alerts recorded yet.</p>}
      </div>
      <h4>Record a reference comparison</h4>
      <div className="soil-form-grid">
        <label>Parameter<select value={draft.parameter} onChange={e => update("parameter", e.target.value)}>
          <option value="PH">pH</option><option value="NITROGEN">Nitrogen (N)</option><option value="PHOSPHORUS">Phosphorus (P)</option><option value="POTASSIUM">Potassium (K)</option><option value="MOISTURE">Moisture</option><option value="TEMPERATURE">Temperature</option><option value="EC">Electrical conductivity (EC)</option>
        </select></label>
        <label>Sensor value<input type="number" step="any" value={draft.sensorValue} onChange={e => update("sensorValue", e.target.value)} placeholder="Sensor reading"/></label>
        <label>Reference value<input type="number" step="any" value={draft.referenceValue} onChange={e => update("referenceValue", e.target.value)} placeholder="Reference test"/></label>
        <label>Unit<input value={draft.unit} onChange={e => update("unit", e.target.value)} placeholder="e.g. pH, mg/kg, %"/></label>
        <label>Reference method<input value={draft.referenceMethod} onChange={e => update("referenceMethod", e.target.value)} placeholder="e.g. calibrated pH meter / lab report"/></label>
        <label>Comparison date/time<input type="datetime-local" value={draft.observedAt} onChange={e => update("observedAt", e.target.value)}/></label>
        <label className="soil-notes">Notes (optional)<input value={draft.notes} onChange={e => update("notes", e.target.value)} placeholder="Sample ID, conditions, operator…"/></label>
      </div>
      <button className="soil-save" type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save reference comparison"}</button>
      <p className="soil-intelligence-note">AKEBO calculates the absolute and percentage difference for review only. No automatic pass/fail threshold is applied because acceptable tolerances depend on the sensor, parameter, method and units.</p>
      {records.length > 0 ? <div className="soil-record-list">{records.map(record => <div key={record.id}>
        <strong>{record.parameter.replaceAll("_", " ")} · {formatDate(record.observedAt)}</strong>
        <span>Sensor: {record.sensorValue} {record.unit} · Reference: {record.referenceValue} {record.unit}</span>
        <small>Absolute difference: {record.absoluteDifference.toPrecision(4)} {record.unit}{record.percentageDifference === null ? "" : ` · Difference: ${record.percentageDifference.toFixed(2)}%`}</small>
        <small>Method: {record.referenceMethod} · Recorded, not independently verified{record.notes ? ` · ${record.notes}` : ""}</small>
      </div>)}</div> : <p className="soil-message">No reference comparisons recorded yet.</p>}
      {message && <p className="soil-message" role="status">{message}</p>}
    </div>
  </details>;
}
