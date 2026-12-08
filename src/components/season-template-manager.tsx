"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type SeasonTask = { title: string; description?: string | null; offsetDays: number };
type SeasonTemplate = { id: string; name: string; crop: string | null; tasks: SeasonTask[] };
type FarmOption = { id: string; name: string; fields: { id: string; name: string }[] };

export function SeasonTemplateManager({ farms }: { farms: FarmOption[] }) {
  const [templates, setTemplates] = useState<SeasonTemplate[]>([]);
  const [name, setName] = useState("");
  const [crop, setCrop] = useState("");
  const [taskLines, setTaskLines] = useState("");
  const [target, setTarget] = useState("");
  const [anchorDate, setAnchorDate] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const fields = useMemo(() => farms.flatMap(farm => farm.fields.map(field => ({
    id: field.id, farmId: farm.id, label: farm.name + " · " + field.name,
  }))), [farms]);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/season-templates", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load saved templates.");
      setTemplates(result.templates ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load templates.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const parseTasks = (): SeasonTask[] => taskLines.split("\\n").map(line => line.trim()).filter(Boolean).map(line => {
    const [title, offset, ...description] = line.split("|").map(part => part.trim());
    return { title, offsetDays: Number(offset), description: description.join(" | ") || null };
  });

  const save = async () => {
    const tasks = parseTasks();
    if (name.trim().length < 2 || !tasks.length || tasks.some(task => task.title.length < 3 || !Number.isInteger(task.offsetDays) || task.offsetDays < -365 || task.offsetDays > 730)) {
      setMessage("Enter a template name and valid task lines: Task name | days from anchor date | optional note.");
      return;
    }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/season-templates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim(), crop: crop.trim() || null, tasks }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save template.");
      setName(""); setCrop(""); setTaskLines("");
      setMessage("Season template saved to your account.");
      await load(); setSelectedTemplate(result.template.id);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save template."); }
    finally { setBusy(false); }
  };

  const apply = async () => {
    const template = templates.find(item => item.id === selectedTemplate);
    const field = fields.find(item => item.id === target);
    if (!template || !field || !anchorDate) { setMessage("Choose a saved template, target field and anchor date."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/season-templates/" + template.id + "/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ farmId: field.farmId, fieldId: field.id, anchorDate: new Date(anchorDate + "T12:00:00.000Z").toISOString() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not apply template.");
      setMessage(result.createdCount + " tasks added to " + field.label + ". Refresh farm planning to see them.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not apply template."); }
    finally { setBusy(false); }
  };

  return <section className="season-template-manager">
    <div><strong>Reusable season templates</strong><small>Build your own task sequence and reuse it on another field. A day offset is relative to the anchor date you choose when applying it.</small></div>
    <label>Template name<input value={name} onChange={event => setName(event.target.value)} maxLength={100} placeholder="e.g. My bean season checklist"/></label>
    <label>Crop (optional)<input value={crop} onChange={event => setCrop(event.target.value)} maxLength={100} placeholder="e.g. Beans"/></label>
    <label>Tasks — one per line<textarea value={taskLines} onChange={event => setTaskLines(event.target.value)} rows={4} placeholder={"Field preparation | -7 | My own preparation checklist\nInspect field | 14 | Record observations"}/></label>
    <small className="season-template-hint">Format: task name | days from anchor date | optional note. Negative values schedule before the anchor date. These are user-defined tasks, not AKEBO agronomy recommendations.</small>
    <button type="button" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save my template"}</button>
    <div className="season-template-apply">
      <label>Saved template<select value={selectedTemplate} onChange={event => setSelectedTemplate(event.target.value)}><option value="">Choose template</option>{templates.map(template => <option key={template.id} value={template.id}>{template.name}{template.crop ? " · " + template.crop : ""}</option>)}</select></label>
      <label>Target field<select value={target} onChange={event => setTarget(event.target.value)}><option value="">Choose field</option>{fields.map(field => <option key={field.id} value={field.id}>{field.label}</option>)}</select></label>
      <label>Anchor date<input type="date" value={anchorDate} onChange={event => setAnchorDate(event.target.value)}/></label>
      <button type="button" disabled={busy || !templates.length || !fields.length} onClick={() => void apply()}>Apply template</button>
    </div>
    {message && <p role="status">{message}</p>}
  </section>;
}
