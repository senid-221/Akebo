"use client";

import { FormEvent, useEffect, useState } from "react";
import { FarmDecisionEngine } from "@/components/farm-decision-engine";
import { Leaf, MessageCircle, Send, UploadCloud } from "lucide-react";

type Farm = { id: string; name: string };
type KnowledgeCitation = { title: string; url: string };
type ChatMessage = { role: "farmer" | "akebo"; text: string; citations?: KnowledgeCitation[] };

export function AIWorkspace() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [farmId, setFarmId] = useState("");
  const [language, setLanguage] = useState<"rw" | "en">("rw");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [advisorError, setAdvisorError] = useState("");
  const [growthStage, setGrowthStage] = useState("unknown");
  const [waterAccess, setWaterAccess] = useState("unknown");
  const [crop, setCrop] = useState("");
  const [district, setDistrict] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [assessment, setAssessment] = useState("");
  const [cropBusy, setCropBusy] = useState(false);
  const [cropError, setCropError] = useState("");

  useEffect(() => {
    fetch("/api/farms", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(data => {
      if (data?.farms) setFarms(data.farms);
    }).catch(() => undefined);
  }, []);

  async function askAdvisor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = question.trim();
    if (!prompt || busy) return;
    setAdvisorError("");
    setMessages(current => [...current, { role: "farmer", text: prompt }]);
    setQuestion("");
    setBusy(true);
    try {
      const response = await fetch("/api/ai/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: prompt, language, ...(farmId ? { farmId } : {}), farmContext: { growthStage, waterAccess } }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI advisor could not answer.");
      setMessages(current => [...current, { role: "akebo", text: data.answer, citations: Array.isArray(data.citations) ? data.citations : [] }]);
    } catch (error) {
      setAdvisorError(error instanceof Error ? error.message : "Could not contact AKEBO AI.");
    } finally { setBusy(false); }
  }

  async function checkCrop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photo || cropBusy) return;
    if (photo.size > 4 * 1024 * 1024) { setCropError("Choose an image smaller than 4 MB."); return; }
    setCropError(""); setAssessment(""); setCropBusy(true);
    try {
      const imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          const comma = result.indexOf(",");
          if (comma < 0) reject(new Error("Could not read image file."));
          else resolve(result.slice(comma + 1));
        };
        reader.onerror = () => reject(new Error("Could not read image file."));
        reader.readAsDataURL(photo);
      });
      const response = await fetch("/api/ai/crop-doctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mimeType: photo.type, language, ...(crop.trim() ? { crop: crop.trim() } : {}), ...(district.trim() ? { district: district.trim() } : {}), ...(symptoms.trim() ? { symptoms: symptoms.trim() } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Crop assessment failed.");
      setAssessment(data.assessment);
    } catch (error) {
      setCropError(error instanceof Error ? error.message : "Could not assess this image.");
    } finally { setCropBusy(false); }
  }

  return <section className="ai-workspace" id="ai-workspace">
    <div className="ai-tool"><div className="ai-tool-head"><div className="ai-tool-icon"><MessageCircle size={17}/></div><div><h3>AKEBO AI Advisor</h3><p>Ask farming questions and get practical guidance.</p></div></div>
      <div className="ai-controls"><label>Language<select value={language} onChange={e => setLanguage(e.target.value as "rw" | "en")}><option value="rw">Kinyarwanda</option><option value="en">English</option></select></label><label>Farm context<select value={farmId} onChange={e => setFarmId(e.target.value)}><option value="">No saved farm</option>{farms.map(farm => <option key={farm.id} value={farm.id}>{farm.name}</option>)}</select></label><label>{language === "rw" ? "Icyiciro cy’igihingwa" : "Confirmed crop stage"}<select value={growthStage} onChange={e => setGrowthStage(e.target.value)}><option value="unknown">{language === "rw" ? "Sinzi neza" : "Not sure"}</option><option value="seedling">{language === "rw" ? "Ingemwe" : "Seedling"}</option><option value="vegetative">{language === "rw" ? "Gikura amababi n’igiti" : "Vegetative growth"}</option><option value="flowering">{language === "rw" ? "Kurabya" : "Flowering"}</option><option value="fruiting_or_grain_filling">{language === "rw" ? "Gutanga imbuto / kuzura kw’intete" : "Fruiting / grain filling"}</option><option value="maturity">{language === "rw" ? "Kwera / kwitegura gusarurwa" : "Maturity"}</option></select></label><label>{language === "rw" ? "Amazi ahari" : "Water access"}<select value={waterAccess} onChange={e => setWaterAccess(e.target.value)}><option value="unknown">{language === "rw" ? "Ntibizwi" : "Not specified"}</option><option value="rainfed">{language === "rw" ? "Imvura gusa" : "Rain-fed"}</option><option value="irrigated">{language === "rw" ? "Kuhira" : "Irrigated"}</option><option value="marshland">{language === "rw" ? "Igishanga" : "Marshland"}</option></select></label></div>
      <FarmDecisionEngine farmId={farmId} language={language} />
      <div className="ai-messages">{messages.length ? messages.map((message, i) => <div className={`ai-message ${message.role}`} key={i}><small>{message.role === "farmer" ? "You" : "AKEBO"}</small><p>{message.text}</p>{message.citations?.length ? <div className="ai-citations"><strong>Sources / Aho byavuye</strong>{message.citations.map(source => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>)}</div> : null}</div>) : <div className="ai-welcome">Ask about crop selection, planting, soil care, pest symptoms or farm planning.</div>}{busy && <div className="ai-thinking">AKEBO is thinking…</div>}</div>
      {advisorError && <p className="auth-error">{advisorError}</p>}
      <form className="ai-question-form" onSubmit={askAdvisor}><textarea value={question} onChange={e => setQuestion(e.target.value)} rows={2} maxLength={4000} required placeholder={language === "rw" ? "Andika ikibazo cyawe ku buhinzi…" : "Ask an agriculture question…"}/><button className="auth-submit" disabled={busy || !question.trim()} aria-label="Send question"><Send size={16}/></button></form>
      <p className="ai-disclaimer">AI guidance can be wrong. Official-source search is limited to selected Rwandan institutions and international agriculture organizations. Check source dates and verify important crop or chemical decisions with a qualified agronomist.</p>
    </div>
    <div className="ai-tool"><div className="ai-tool-head"><div className="ai-tool-icon"><Leaf size={17}/></div><div><h3>AI Crop Doctor</h3><p>Upload a crop photo for visual symptom triage.</p></div></div>
      <form className="crop-form" onSubmit={checkCrop}><label>Crop name (optional)<input value={crop} onChange={e => setCrop(e.target.value)} maxLength={100} placeholder="e.g. Beans, maize"/></label><label>District (optional)<input value={district} onChange={e => setDistrict(e.target.value)} maxLength={100} placeholder="e.g. Huye, Musanze"/></label><label>What symptoms do you see?<textarea value={symptoms} onChange={e => setSymptoms(e.target.value)} rows={2} maxLength={1200} placeholder="Spots, yellow leaves, wilting…"/></label><label className="crop-upload"><UploadCloud size={20}/><span>{photo ? photo.name : "Choose crop photo (JPEG, PNG, WebP; max 4 MB)"}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setPhoto(e.target.files?.[0] ?? null)} required/></label><button className="auth-submit" disabled={cropBusy || !photo}>{cropBusy ? "Assessing image…" : "Assess crop photo"}</button></form>
      {cropError && <p className="auth-error">{cropError}</p>}{assessment && <div className="crop-assessment"><strong>AI assessment</strong><p>{assessment}</p><small>AI triage only — not a confirmed diagnosis.</small></div>}
    </div>
  </section>;
}
