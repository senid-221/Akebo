"use client";

import { useCallback, useEffect, useState } from "react";
import { FlaskConical, Plus, RefreshCw } from "lucide-react";
import { SoilLiveMonitor } from "@/components/soil-live-monitor";
import { SoilInspectorAssignments } from "@/components/soil-inspector-assignments";

type SoilField = { id: string; name: string };
type SoilFarm = { id: string; name: string; fields: SoilField[] };
type SoilRecord = {
  id: string; testDate: string; sourceType: string; labName: string | null; sampleId: string | null;
  ph: number | null; nitrogen: number | null; nitrogenUnit: string | null;
  phosphorus: number | null; phosphorusUnit: string | null; potassium: number | null; potassiumUnit: string | null;
  organicMatter: number | null; organicMatterUnit: string | null; notes: string | null;
  recordedByUser?: { name: string } | null;
};
type Draft = {
  testDate: string; sourceType: "LAB_MEASURED" | "FARMER_ENTERED" | "ESTIMATED";
  labName: string; sampleId: string; ph: string; nitrogen: string; nitrogenUnit: string;
  phosphorus: string; phosphorusUnit: string; potassium: string; potassiumUnit: string;
  organicMatter: string; notes: string;
};
const emptyDraft = (): Draft => ({
  testDate: new Date().toISOString().slice(0, 10), sourceType: "FARMER_ENTERED",
  labName: "", sampleId: "", ph: "", nitrogen: "", nitrogenUnit: "mg/kg",
  phosphorus: "", phosphorusUnit: "mg/kg", potassium: "", potassiumUnit: "mg/kg",
  organicMatter: "", notes: "",
});
const numberOrNull = (value: string) => value.trim() === "" ? null : Number(value);

export function SoilIntelligence({ farms, inspectorMode = false }: { farms: SoilFarm[]; inspectorMode?: boolean }) {
  const [records, setRecords] = useState<Record<string, SoilRecord[]>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const entries = await Promise.all(farms.flatMap(farm => farm.fields.map(async field => {
        const response = await fetch(`/api/fields/${field.id}/soil-tests`, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load soil test records.");
        return [field.id, result.records as SoilRecord[]] as const;
      })));
      setRecords(Object.fromEntries(entries));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load soil records.");
    } finally { setLoading(false); }
  }, [farms]);
  useEffect(() => { void load(); }, [load]);

  const update = (fieldId: string, key: keyof Draft, value: string) => {
    setDrafts(current => ({ ...current, [fieldId]: { ...(current[fieldId] ?? emptyDraft()), [key]: value } }));
  };
  const save = async (fieldId: string) => {
    const draft = drafts[fieldId] ?? emptyDraft();
    setSaving(fieldId); setMessage("");
    try {
      const response = await fetch(`/api/fields/${fieldId}/soil-tests`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testDate: draft.testDate, sourceType: draft.sourceType, labName: draft.labName || null,
          sampleId: draft.sampleId || null, ph: numberOrNull(draft.ph),
          nitrogen: numberOrNull(draft.nitrogen), nitrogenUnit: draft.nitrogen ? draft.nitrogenUnit : null,
          phosphorus: numberOrNull(draft.phosphorus), phosphorusUnit: draft.phosphorus ? draft.phosphorusUnit : null,
          potassium: numberOrNull(draft.potassium), potassiumUnit: draft.potassium ? draft.potassiumUnit : null,
          organicMatter: numberOrNull(draft.organicMatter), organicMatterUnit: "%",
          notes: draft.notes || null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save soil test.");
      setRecords(current => ({ ...current, [fieldId]: [result.record, ...(current[fieldId] ?? [])] }));
      setDrafts(current => ({ ...current, [fieldId]: emptyDraft() }));
      setMessage("Soil test record saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save soil test.");
    } finally { setSaving(null); }
  };

  if (!farms.length) return null;
  return <section className="soil-intelligence">
    <div className="soil-intelligence-head">
      <div><span className="eyebrow">MEASURED FIELD DATA</span><h3><FlaskConical size={17}/> Soil Intelligence</h3><p>Keep soil laboratory results and farmer-entered observations attached to each field.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh soil records"><RefreshCw size={14}/></button>
    </div>
    <div className="soil-intelligence-note">AKEBO stores the values and units you provide. It does not classify soil fertility or prescribe fertilizer from incomplete or unverified measurements.</div>
    {farms.map(farm => farm.fields.map(field => {
      const draft = drafts[field.id] ?? emptyDraft();
      const fieldRecords = records[field.id] ?? [];
      return <article className="soil-field-card" key={field.id}>
        <div className="soil-field-title"><strong>{farm.name} / {field.name}</strong><span>{fieldRecords.length} record{fieldRecords.length === 1 ? "" : "s"}</span></div>
        {!inspectorMode && <SoilInspectorAssignments fieldId={field.id}/>}
        <SoilLiveMonitor fieldId={field.id} inspectorMode={inspectorMode}/>
        <div className="soil-form-grid">
          <label>Test date<input type="date" value={draft.testDate} onChange={e => update(field.id, "testDate", e.target.value)}/></label>
          <label>Data source<select value={draft.sourceType} onChange={e => update(field.id, "sourceType", e.target.value)}><option value="LAB_MEASURED">Laboratory measured</option><option value="FARMER_ENTERED">Farmer entered</option><option value="ESTIMATED">Estimated (not measured)</option></select></label>
          <label>Laboratory (optional)<input value={draft.labName} onChange={e => update(field.id, "labName", e.target.value)} placeholder="Laboratory name"/></label>
          <label>Sample ID (optional)<input value={draft.sampleId} onChange={e => update(field.id, "sampleId", e.target.value)} placeholder="Lab sample reference"/></label>
          <label>Soil pH (0–14)<input type="number" min="0" max="14" step="0.1" value={draft.ph} onChange={e => update(field.id, "ph", e.target.value)} placeholder="e.g. 5.8"/></label>
          <label>Nitrogen<input type="number" min="0" step="any" value={draft.nitrogen} onChange={e => update(field.id, "nitrogen", e.target.value)}/><select aria-label="Nitrogen unit" value={draft.nitrogenUnit} onChange={e => update(field.id, "nitrogenUnit", e.target.value)}><option>mg/kg</option><option>g/kg</option><option>%</option></select></label>
          <label>Phosphorus<input type="number" min="0" step="any" value={draft.phosphorus} onChange={e => update(field.id, "phosphorus", e.target.value)}/><select aria-label="Phosphorus unit" value={draft.phosphorusUnit} onChange={e => update(field.id, "phosphorusUnit", e.target.value)}><option>mg/kg</option><option>g/kg</option><option>%</option></select></label>
          <label>Potassium<input type="number" min="0" step="any" value={draft.potassium} onChange={e => update(field.id, "potassium", e.target.value)}/><select aria-label="Potassium unit" value={draft.potassiumUnit} onChange={e => update(field.id, "potassiumUnit", e.target.value)}><option>mg/kg</option><option>g/kg</option><option>%</option></select></label>
          <label>Organic matter (%)<input type="number" min="0" max="100" step="0.1" value={draft.organicMatter} onChange={e => update(field.id, "organicMatter", e.target.value)}/></label>
          <label className="soil-notes">Notes / evidence<input value={draft.notes} onChange={e => update(field.id, "notes", e.target.value)} placeholder="Method, report reference, or field observation"/></label>
        </div>
        <button className="soil-save" type="button" onClick={() => void save(field.id)} disabled={saving === field.id || !draft.testDate}><Plus size={13}/>{saving === field.id ? "Saving…" : "Save soil record"}</button>
        {fieldRecords.length > 0 && <div className="soil-record-list">{fieldRecords.map(record => <div key={record.id}>
          <strong>{new Date(record.testDate).toLocaleDateString("en-RW")} · {record.sourceType.replaceAll("_", " ").toLowerCase()}</strong>
          <span>{[record.ph !== null ? `pH ${record.ph}` : null, record.nitrogen !== null ? `N ${record.nitrogen} ${record.nitrogenUnit}` : null, record.phosphorus !== null ? `P ${record.phosphorus} ${record.phosphorusUnit}` : null, record.potassium !== null ? `K ${record.potassium} ${record.potassiumUnit}` : null, record.organicMatter !== null ? `Organic matter ${record.organicMatter}%` : null].filter(Boolean).join(" · ") || "No numeric measurements entered"}</span>
          {(record.recordedByUser?.name || record.labName || record.sampleId || record.notes) && <small>{[record.recordedByUser?.name ? `Recorded by ${record.recordedByUser.name}` : null, record.labName, record.sampleId, record.notes].filter(Boolean).join(" · ")}</small>}
        </div>)}</div>}
      </article>;
    }))}
    {message && <p className="soil-message" role="status">{message}</p>}
  </section>;
}
