"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { BarChart3, RefreshCw, Wheat } from "lucide-react";

type Farm = { id: string; name: string };
type Field = { id: string; name: string; areaHectare: number | null; cropCycles?: { crop: string }[] };
type Harvest = { id: string; crop: string; quantityKg: string; harvestDate: string; saleAmountRwf: string | null; yieldKgPerHectare: number | null; field: { id: string; name: string; areaHectare: number | null } };
type CropYear = { crop: string; year: number; quantityKg: number; salesRwf: number; recordedFieldAreaHectares: number | null; yieldKgPerHectare: number | null };
type Expense = { id: string; category: string; description: string | null; amountRwf: string; expenseDate: string; field: { id: string; name: string } };

const money = (value: number) => new Intl.NumberFormat("en-RW", { maximumFractionDigits: 0 }).format(value);
const kg = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);

export function HarvestYieldIntelligence() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [farmId, setFarmId] = useState("");
  const [fields, setFields] = useState<Field[]>([]);
  const [harvests, setHarvests] = useState<Harvest[]>([]);
  const [cropYears, setCropYears] = useState<CropYear[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [totalSalesAll, setTotalSalesAll] = useState(0);
  const [expenseCategory, setExpenseCategory] = useState("Seeds");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [fieldId, setFieldId] = useState("");
  const [crop, setCrop] = useState("");
  const [quantity, setQuantity] = useState("");
  const [sales, setSales] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [analysisLanguage, setAnalysisLanguage] = useState<"rw" | "en">("rw");
  const [analyzing, setAnalyzing] = useState(false);

  async function loadFarmRecords(selectedFarmId?: string) {
    setError("");
    const farmResponse = await fetch("/api/farms", { cache: "no-store" });
    if (!farmResponse.ok) throw new Error("Could not load your farms.");
    const farmData = await farmResponse.json();
    const farmList: Farm[] = farmData.farms ?? [];
    setFarms(farmList);
    const activeFarm = selectedFarmId && farmList.some(f => f.id === selectedFarmId) ? selectedFarmId : (farmId || farmList[0]?.id || "");
    setFarmId(activeFarm);
    if (!activeFarm) { setFields([]); setHarvests([]); setCropYears([]); return; }
    const [fieldResponse, harvestResponse, expenseResponse] = await Promise.all([
      fetch(`/api/farms/${activeFarm}/fields`, { cache: "no-store" }),
      fetch(`/api/farms/${activeFarm}/harvests`, { cache: "no-store" }),
      fetch(`/api/farms/${activeFarm}/expenses`, { cache: "no-store" }),
    ]);
    if (!fieldResponse.ok || !harvestResponse.ok || !expenseResponse.ok) throw new Error("Could not load farm records.");
    const [fieldData, harvestData, expenseData] = await Promise.all([fieldResponse.json(), harvestResponse.json(), expenseResponse.json()]);
    const fieldList: Field[] = fieldData.fields ?? [];
    setFields(fieldList);
    setHarvests(harvestData.harvests ?? []);
    setCropYears(harvestData.cropYearSummary ?? []);
    setExpenses(expenseData.expenses ?? []);
    setTotalExpenses(Number(expenseData.summary?.totalRwf ?? 0));
    setTotalSalesAll(Number(harvestData.summary?.salesRwf ?? 0));
    setFieldId(current => fieldList.some(f => f.id === current) ? current : (fieldList[0]?.id ?? ""));
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const farmResponse = await fetch("/api/farms", { cache: "no-store" });
        if (!farmResponse.ok) throw new Error("Could not load your farms.");
        const farmData = await farmResponse.json();
        const farmList: Farm[] = farmData.farms ?? [];
        if (!active) return;
        setFarms(farmList);
        const selected = farmList[0]?.id ?? "";
        setFarmId(selected);
        if (selected) {
          const [fr, hr, er] = await Promise.all([fetch(`/api/farms/${selected}/fields`, { cache: "no-store" }), fetch(`/api/farms/${selected}/harvests`, { cache: "no-store" }), fetch(`/api/farms/${selected}/expenses`, { cache: "no-store" })]);
          if (!fr.ok || !hr.ok || !er.ok) throw new Error("Could not load farm records.");
          const [fd, hd, ed] = await Promise.all([fr.json(), hr.json(), er.json()]);
          if (!active) return;
          setFields(fd.fields ?? []);
          setHarvests(hd.harvests ?? []);
          setCropYears(hd.cropYearSummary ?? []);
          setExpenses(ed.expenses ?? []);
          setTotalExpenses(Number(ed.summary?.totalRwf ?? 0));
          setTotalSalesAll(Number(hd.summary?.salesRwf ?? 0));
          setFieldId(fd.fields?.[0]?.id ?? "");
        }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Could not load harvest data."); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  const totalKg = useMemo(() => harvests.reduce((sum, h) => sum + Number(h.quantityKg), 0), [harvests]);
  const totalSales = totalSalesAll;
  const recordedCashDifference = totalSales - totalExpenses;
  const selectedField = fields.find(field => field.id === fieldId);

  async function changeFarm(nextId: string) {
    setFarmId(nextId);
    setNotice("");
    try {
      const [fr, hr, er] = await Promise.all([fetch(`/api/farms/${nextId}/fields`, { cache: "no-store" }), fetch(`/api/farms/${nextId}/harvests`, { cache: "no-store" }), fetch(`/api/farms/${nextId}/expenses`, { cache: "no-store" })]);
      if (!fr.ok || !hr.ok || !er.ok) throw new Error("Could not load this farm's records.");
      const [fd, hd, ed] = await Promise.all([fr.json(), hr.json(), er.json()]);
      setFields(fd.fields ?? []);
      setHarvests(hd.harvests ?? []);
      setCropYears(hd.cropYearSummary ?? []);
      setExpenses(ed.expenses ?? []);
      setTotalExpenses(Number(ed.summary?.totalRwf ?? 0));
      setTotalSalesAll(Number(hd.summary?.salesRwf ?? 0));
      setFieldId(fd.fields?.[0]?.id ?? "");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load this farm."); }
  }

  async function submitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!farmId || !fieldId) { setError("Add a field before recording a farm expense."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/farms/${farmId}/expenses`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fieldId, category: expenseCategory, description: expenseDescription.trim() || null, amountRwf: Number(expenseAmount), expenseDate: new Date(expenseDate + "T12:00:00.000Z").toISOString() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save expense.");
      setExpenseDescription(""); setExpenseAmount("");
      await loadFarmRecords(farmId);
      setNotice("Expense record saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save expense."); }
    finally { setSaving(false); }
  }

  async function runYieldAnalysis() {
    if (!farmId) return;
    setAnalyzing(true); setError(""); setAnalysis("");
    try {
      const response = await fetch("/api/ai/yield-analysis", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ farmId, language: analysisLanguage }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not analyze yield records.");
      setAnalysis(data.analysis);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not analyze yield records."); }
    finally { setAnalyzing(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!farmId || !fieldId) { setError("Add a field to this farm before recording a harvest."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/farms/${farmId}/harvests`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fieldId, crop, quantityKg: Number(quantity), saleAmountRwf: sales.trim() ? Number(sales) : null, harvestDate: new Date(date + "T12:00:00.000Z").toISOString() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save harvest.");
      setCrop(""); setQuantity(""); setSales("");
      await loadFarmRecords(farmId);
      setNotice("Harvest record saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save harvest."); }
    finally { setSaving(false); }
  }

  return <section className="harvest-intel">
    <div className="harvest-intel-head"><div><div className="eyebrow">FARM PERFORMANCE</div><h2><Wheat size={19}/> Harvest & Yield Intelligence</h2><p>Record actual harvests and compare recorded crop results over time.</p></div><button type="button" className="crop-risk-refresh" onClick={() => { setLoading(true); loadFarmRecords().catch(e => setError(e.message)).finally(() => setLoading(false)); }} aria-label="Refresh harvest data"><RefreshCw size={15}/></button></div>
    <div className="harvest-intel-note">Yield is calculated only when the field area has been recorded. Crop-year comparisons use recorded harvests and unique field areas; they are not yield forecasts.</div>
    {farms.length > 0 && <label className="harvest-farm-select">Farm<select value={farmId} onChange={e => changeFarm(e.target.value)}>{farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
    {loading ? <div className="harvest-empty">Loading harvest records…</div> : farms.length === 0 ? <div className="harvest-empty">Add a farm and field to start recording harvests.</div> : <>
      <div className="harvest-metrics"><div><span>Total recorded harvest</span><strong>{kg(totalKg)} kg</strong></div><div><span>Recorded sales</span><strong>{money(totalSales)} RWF</strong></div><div><span>Recorded expenses</span><strong>{money(totalExpenses)} RWF</strong></div></div>
      <form className="harvest-form" onSubmit={submit}>
        <label>Field<select required value={fieldId} onChange={e => setFieldId(e.target.value)}><option value="">Select field</option>{fields.map(f => <option key={f.id} value={f.id}>{f.name}{f.areaHectare ? ` · ${f.areaHectare} ha` : " · area not set"}</option>)}</select></label>
        <label>Crop<input required minLength={2} maxLength={100} value={crop} onChange={e => setCrop(e.target.value)} placeholder="e.g. Maize"/></label>
        <label>Quantity (kg)<input required type="number" min="0.01" step="0.01" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="e.g. 450"/></label>
        <label>Sales (RWF, optional)<input type="number" min="0" step="0.01" value={sales} onChange={e => setSales(e.target.value)} placeholder="Amount received"/></label>
        <label>Harvest date<input required type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
        <button className="auth-submit compact" type="submit" disabled={saving || !fields.length}>{saving ? "Saving…" : "Save harvest"}</button>
      </form>
      {selectedField && !selectedField.areaHectare && <p className="harvest-muted">The selected field has no area recorded, so kg/ha cannot yet be calculated.</p>}
      {notice && <p className="harvest-success">{notice}</p>}
      {error && <p className="harvest-error">{error}</p>}
      <div className="harvest-section-title"><BarChart3 size={15}/> Crop performance by year</div>
      {cropYears.length ? <div className="harvest-table-wrap"><table className="harvest-table"><thead><tr><th>Crop</th><th>Year</th><th>Harvest</th><th>Area</th><th>Yield</th><th>Sales</th></tr></thead><tbody>{cropYears.map((row, i) => <tr key={row.crop + row.year + i}><td>{row.crop}</td><td>{row.year}</td><td>{kg(row.quantityKg)} kg</td><td>{row.recordedFieldAreaHectares ? kg(row.recordedFieldAreaHectares) + " ha" : "—"}</td><td>{row.yieldKgPerHectare !== null ? kg(row.yieldKgPerHectare) + " kg/ha" : "Area missing"}</td><td>{money(row.salesRwf)} RWF</td></tr>)}</tbody></table></div> : <div className="harvest-empty">No harvest has been recorded for this farm yet.</div>}
      <div className="harvest-section-title">Recent harvest records</div>
      {harvests.length ? <div className="harvest-record-list">{harvests.slice(0, 12).map(h => <article key={h.id}><div><strong>{h.crop}</strong><small>{h.field.name} · {new Date(h.harvestDate).toLocaleDateString()}</small></div><div><strong>{kg(Number(h.quantityKg))} kg</strong><small>{h.yieldKgPerHectare !== null ? kg(h.yieldKgPerHectare) + " kg/ha" : "Field area not recorded"}</small></div></article>)}</div> : null}
      <div className="harvest-section-title">Farm costs & cash position</div>
      <div className="profitability-summary"><div><span>Recorded sales</span><strong>{money(totalSales)} RWF</strong></div><div><span>Recorded expenses</span><strong>{money(totalExpenses)} RWF</strong></div><div><span>Difference (sales − expenses)</span><strong className={recordedCashDifference >= 0 ? "positive" : "negative"}>{money(recordedCashDifference)} RWF</strong></div></div>
      <p className="harvest-muted">This is a difference between recorded sales and recorded expenses only—not verified profit. It may exclude unrecorded costs, unsold harvest, household labour, equipment depreciation, loans and other cash flows.</p>
      <form className="harvest-form expense-form" onSubmit={submitExpense}>
        <label>Field<select required value={fieldId} onChange={e => setFieldId(e.target.value)}><option value="">Select field</option>{fields.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label>Expense category<select value={expenseCategory} onChange={e => setExpenseCategory(e.target.value)}>{["Seeds","Fertilizer","Crop protection","Labour","Land preparation","Irrigation","Transport","Equipment","Other"].map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Amount (RWF)<input required type="number" min="0.01" step="0.01" value={expenseAmount} onChange={e => setExpenseAmount(e.target.value)} placeholder="e.g. 25000"/></label>
        <label>Description (optional)<input maxLength={1000} value={expenseDescription} onChange={e => setExpenseDescription(e.target.value)} placeholder="What was purchased or paid?"/></label>
        <label>Date<input required type="date" value={expenseDate} onChange={e => setExpenseDate(e.target.value)}/></label>
        <button className="auth-submit compact" type="submit" disabled={saving || !fields.length}>{saving ? "Saving…" : "Save expense"}</button>
      </form>
      <div className="harvest-section-title">Recent expense records</div>
      {expenses.length ? <div className="harvest-record-list">{expenses.slice(0, 12).map(item => <article key={item.id}><div><strong>{item.category}</strong><small>{item.field.name}{item.description ? " · " + item.description : ""} · {new Date(item.expenseDate).toLocaleDateString()}</small></div><div><strong>{money(Number(item.amountRwf))} RWF</strong></div></article>)}</div> : <div className="harvest-empty">No expenses recorded for this farm yet.</div>}
      <div className="yield-ai-panel">
        <div className="yield-ai-head"><div><strong>AI Yield Analysis</strong><small>Evidence-based review of your saved harvest, field and expense records.</small></div><select aria-label="Analysis language" value={analysisLanguage} onChange={e => setAnalysisLanguage(e.target.value as "rw" | "en")}><option value="rw">Kinyarwanda</option><option value="en">English</option></select></div>
        <button type="button" className="auth-submit compact" onClick={runYieldAnalysis} disabled={analyzing || !harvests.length}>{analyzing ? "Analyzing records…" : "Analyze my farm yield"}</button>
        {!harvests.length && <p className="harvest-muted">Record at least one harvest before requesting an analysis.</p>}
        {analysis && <div className="yield-ai-result" aria-live="polite">{analysis}</div>}
        <p className="harvest-muted">AI findings are decision support, not proof of cause. Comparisons may be limited when crop varieties, field areas or record coverage differ.</p>
      </div>
    </>}
  </section>;
}
