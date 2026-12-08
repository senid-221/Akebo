"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, ListChecks, RefreshCw } from "lucide-react";

type Recommendation = {
  id: string;
  fieldId: string | null;
  category: string;
  priority: string;
  title: string;
  rationale: string;
  nextAction: string;
  evidence: Array<{ source: string; recordedAt?: string; detail: string }>;
  missingData: string[];
  status: string;
  dueDate: string | null;
};

export function FarmDecisionEngine({ farmId, language }: { farmId: string; language: "rw" | "en" }) {
  const [items, setItems] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const rw = language === "rw";
  const load = useCallback(async () => {
    if (!farmId) { setItems([]); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/farms/${farmId}/decision-engine`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load farm decisions.");
      setItems(Array.isArray(data.recommendations) ? data.recommendations : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load recommendations.");
    } finally { setLoading(false); }
  }, [farmId]);

  useEffect(() => { void load(); }, [load]);

  async function act(id: string, action: "create_task" | "dismiss") {
    setBusyId(id); setError("");
    try {
      const response = await fetch(`/api/farms/${farmId}/decision-engine`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId: id, action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Action could not be completed.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action could not be completed.");
    } finally { setBusyId(""); }
  }

  if (!farmId) return <div className="farm-decision-empty">{rw ? "Hitamo umurima wabitswe kugira ngo AKEBO igenzure imirimo n'ibimenyetso bihari." : "Select a saved farm to generate evidence-based actions."}</div>;

  return <section className="farm-decision">
    <div className="farm-decision-head">
      <div><div className="farm-decision-title"><ListChecks size={16}/>{rw ? "Ibyemezo by'ubuhinzi" : "Farm decision engine"}</div>
      <p>{rw ? "Ibikorwa bishingiye ku makuru wabitswe; nta gipimo cyangwa umuti bihimbwa." : "Actions derived from saved records; no measurements or treatments are invented."}</p></div>
      <button type="button" className="farm-decision-refresh" onClick={() => void load()} disabled={loading}><RefreshCw size={14}/>{rw ? "Kuvugurura" : "Refresh"}</button>
    </div>
    {error && <p className="farm-decision-error">{error}</p>}
    {loading && !items.length ? <p className="farm-decision-muted">{rw ? "Turimo kugenzura amakuru y'umurima…" : "Checking farm records…"}</p> : null}
    {!loading && !items.length && !error ? <p className="farm-decision-muted">{rw ? "Nta gikorwa gishya cyagaragajwe n'amakuru ahari. Ongeramo imirimo, ibyiciro by'ibihingwa n'ibipimo byizewe uko bibonetse." : "No new action was triggered by the available records. Keep crop stages, tasks and verified measurements up to date."}</p> : null}
    <div className="farm-decision-list">{items.filter(item => !["DISMISSED", "RESOLVED"].includes(item.status)).map(item => <article className="farm-decision-item" key={item.id}>
      <div className="farm-decision-item-top"><span className={`farm-decision-priority ${item.priority.toLowerCase()}`}>{item.priority}</span><span className="farm-decision-category">{item.category.replaceAll("_", " ")}</span></div>
      <strong>{item.title}</strong><p>{item.rationale}</p>
      <div className="farm-decision-action"><b>{rw ? "Igikorwa gikurikira:" : "Suggested next action:"}</b> {item.nextAction}</div>
      {item.evidence?.length ? <details><summary>{rw ? "Ibimenyetso n'aho byavuye" : "Evidence and sources"} ({item.evidence.length})</summary><ul>{item.evidence.map((e, i) => <li key={i}><b>{e.source}</b>{e.recordedAt ? ` · ${new Date(e.recordedAt).toLocaleString()}` : ""}: {e.detail}</li>)}</ul></details> : null}
      {item.missingData?.length ? <div className="farm-decision-missing"><AlertTriangle size={13}/>{rw ? "Ibibura:" : "Missing:"} {item.missingData.join("; ")}</div> : null}
      <div className="farm-decision-buttons">
        {item.status === "OPEN" && item.fieldId ? <button type="button" onClick={() => void act(item.id, "create_task")} disabled={busyId === item.id}>{busyId === item.id ? "…" : <><CheckCircle2 size={13}/>{rw ? "Emera, shyira muri gahunda" : "Approve as task"}</>}</button> : null}
        {item.status === "OPEN" ? <button type="button" className="secondary" onClick={() => void act(item.id, "dismiss")} disabled={busyId === item.id}>{rw ? "Kuraho" : "Dismiss"}</button> : <span>{item.status.replaceAll("_", " ").toLowerCase()}</span>}
      </div>
    </article>)}</div>
    <small className="farm-decision-foot"><Clock3 size={12}/>{rw ? "Ibi ni ibyibutsa n'ibikorwa bishingiye ku makuru abitswe; si isuzuma ry'umuhinzi w'inzobere." : "These are record-based operational prompts, not a substitute for an agronomist's assessment."}</small>
  </section>;
}
