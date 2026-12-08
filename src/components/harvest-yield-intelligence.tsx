"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { BarChart3, FileSpreadsheet, Printer, RefreshCw, Wheat } from "lucide-react";

type Farm = { id: string; name: string };
type Field = { id: string; name: string; areaHectare: number | null; cropCycles?: { crop: string }[] };
type Harvest = { id: string; crop: string; quantityKg: string; harvestDate: string; saleAmountRwf: string | null; yieldKgPerHectare: number | null; field: { id: string; name: string; areaHectare: number | null } };
type CropYear = { crop: string; year: number; quantityKg: number; salesRwf: number; recordedFieldAreaHectares: number | null; yieldKgPerHectare: number | null };
type Expense = { id: string; category: string; description: string | null; amountRwf: string; expenseDate: string; field: { id: string; name: string } };
type FarmComparison = { farmId: string; farmName: string; district: string | null; crop: string; year: number; quantityKg: number; salesRwf: number; recordedFieldAreaHectares: number | null; yieldKgPerHectare: number | null; harvestRecordCount: number };
type FarmReport = {
  error?: string;
  generatedAt: string;
  farm: { id: string; name: string; district: string | null; sector: string | null; village: string | null; areaHectare: number | null };
  summary: { fieldCount: number; harvestCount: number; expenseCount: number; totalHarvestKg: number; totalSalesRwf: number; totalExpensesRwf: number; recordedCashDifferenceRwf: number };
  harvests: { id: string; crop: string; quantityKg: string; saleAmountRwf: string | null; harvestDate: string; fieldName: string; areaHectare: number | null }[];
  expenses: { id: string; category: string; description: string | null; amountRwf: string; expenseDate: string; fieldName: string }[];
  note: string;
};


const money = (value: number) => new Intl.NumberFormat("en-RW", { maximumFractionDigits: 0 }).format(value);
const kg = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);

export function HarvestYieldIntelligence() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [farmId, setFarmId] = useState("");
  const [fields, setFields] = useState<Field[]>([]);
  const [harvests, setHarvests] = useState<Harvest[]>([]);
  const [cropYears, setCropYears] = useState<CropYear[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [comparisonRows, setComparisonRows] = useState<FarmComparison[]>([]);
  const [comparisonYear, setComparisonYear] = useState("all");
  const [comparisonCrop, setComparisonCrop] = useState("all");
  const [comparisonLoading, setComparisonLoading] = useState(false);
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
  const [exporting, setExporting] = useState(false);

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
        void loadFarmComparisons();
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
  const comparisonYears = [...new Set(comparisonRows.map(row => row.year))].sort((a, b) => b - a);
  const comparisonCrops = [...new Set(comparisonRows.map(row => row.crop))].sort((a, b) => a.localeCompare(b));
  const filteredComparisons = comparisonRows.filter(row => (comparisonYear === "all" || String(row.year) === comparisonYear) && (comparisonCrop === "all" || row.crop.toLocaleLowerCase() === comparisonCrop.toLocaleLowerCase()));

  async function loadFarmComparisons() {
    setComparisonLoading(true);
    try {
      const response = await fetch("/api/farms/comparison", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load farm comparisons.");
      setComparisonRows(data.comparisons ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load farm comparisons."); }
    finally { setComparisonLoading(false); }
  }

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

  function csvCell(value: unknown) {
    const text = value == null ? "" : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function downloadFarmExcelCsv(report: FarmReport) {
    const rows: unknown[][] = [
      ["AKEBO FARM REPORT"], ["Farm", report.farm.name], ["District", report.farm.district ?? ""],
      ["Sector", report.farm.sector ?? ""], ["Village", report.farm.village ?? ""],
      ["Generated", report.generatedAt], [],
      ["SUMMARY"], ["Fields", report.summary.fieldCount], ["Harvest records", report.summary.harvestCount],
      ["Expense records", report.summary.expenseCount], ["Harvest (kg)", report.summary.totalHarvestKg],
      ["Recorded sales (RWF)", report.summary.totalSalesRwf], ["Recorded expenses (RWF)", report.summary.totalExpensesRwf],
      ["Sales minus expenses (RWF) - not verified profit", report.summary.recordedCashDifferenceRwf], [],
      ["HARVEST RECORDS"], ["Date", "Field", "Crop", "Quantity (kg)", "Sales (RWF)", "Field area (ha)"],
      ...report.harvests.map((item) => [item.harvestDate.slice(0, 10), item.fieldName, item.crop, item.quantityKg, item.saleAmountRwf ?? "", item.areaHectare ?? ""]),
      [], ["EXPENSE RECORDS"], ["Date", "Field", "Category", "Description", "Amount (RWF)"],
      ...report.expenses.map((item) => [item.expenseDate.slice(0, 10), item.fieldName, item.category, item.description ?? "", item.amountRwf]),
      [], ["NOTE", report.note],
    ];
    const csv = String.fromCharCode(0xfeff) + rows.map(row => row.map(csvCell).join(",")).join(String.fromCharCode(13, 10));
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "akebo-farm-report-" + report.farm.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".csv";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  function escapeReportHtml(value: unknown) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  async function exportFarmReport(format: "excel" | "pdf") {
    if (!farmId || exporting) return;
    const printWindow = format === "pdf" ? window.open("", "_blank") : null;
    if (format === "pdf" && !printWindow) { setError("Allow pop-ups to create the printable PDF report."); return; }
    setExporting(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/farms/${farmId}/report`, { cache: "no-store" });
      const report = await response.json() as FarmReport;
      if (!response.ok) throw new Error(report.error || "Could not generate farm report.");
      if (format === "excel") {
        downloadFarmExcelCsv(report);
        setNotice("Excel-compatible CSV report downloaded. Open it with Excel or import it into a spreadsheet.");
      } else if (printWindow) {
        const esc = escapeReportHtml;
        const harvestRows = report.harvests.map((item) => `<tr><td>${esc(item.harvestDate.slice(0,10))}</td><td>${esc(item.fieldName)}</td><td>${esc(item.crop)}</td><td>${esc(item.quantityKg)}</td><td>${esc(item.saleAmountRwf ?? "—")}</td></tr>`).join("");
        const expenseRows = report.expenses.map((item) => `<tr><td>${esc(item.expenseDate.slice(0,10))}</td><td>${esc(item.fieldName)}</td><td>${esc(item.category)}</td><td>${esc(item.description ?? "")}</td><td>${esc(item.amountRwf)}</td></tr>`).join("");
        printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>AKEBO Farm Report</title><style>
          body{font:12px Arial,sans-serif;color:#263b2d;margin:28px}h1{font-size:22px;margin:0 0 5px}h2{font-size:15px;margin:24px 0 8px}p{color:#617064;line-height:1.5}.meta{margin:0 0 18px}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.metric{border:1px solid #dce6dc;padding:10px;border-radius:6px}.metric small{display:block;color:#6f7d72}.metric strong{display:block;margin-top:5px;font-size:15px}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border:1px solid #dfe7df;padding:7px;text-align:left;font-size:10px}th{background:#f1f5ef} .note{margin-top:22px;padding:10px;background:#f6f8f4;font-size:10px}@media print{body{margin:14mm}.no-print{display:none}tr{break-inside:avoid}}
          </style></head><body><h1>AKEBO Farm Report</h1><p class="meta"><strong>${esc(report.farm.name)}</strong> · ${esc([report.farm.district,report.farm.sector,report.farm.village].filter(Boolean).join(", ") || "Location not recorded")}<br>Generated: ${esc(new Date(report.generatedAt).toLocaleString())}</p>
          <div class="metrics"><div class="metric"><small>Recorded harvest</small><strong>${esc(report.summary.totalHarvestKg)} kg</strong></div><div class="metric"><small>Recorded sales</small><strong>${esc(money(report.summary.totalSalesRwf))} RWF</strong></div><div class="metric"><small>Recorded expenses</small><strong>${esc(money(report.summary.totalExpensesRwf))} RWF</strong></div></div>
          <p><strong>Sales minus expenses:</strong> ${esc(money(report.summary.recordedCashDifferenceRwf))} RWF · ${esc(report.summary.fieldCount)} fields · ${esc(report.summary.harvestCount)} harvest records · ${esc(report.summary.expenseCount)} expense records</p>
          <h2>Harvest records</h2><table><thead><tr><th>Date</th><th>Field</th><th>Crop</th><th>Quantity (kg)</th><th>Sales (RWF)</th></tr></thead><tbody>${harvestRows || "<tr><td colspan='5'>No harvest records</td></tr>"}</tbody></table>
          <h2>Expense records</h2><table><thead><tr><th>Date</th><th>Field</th><th>Category</th><th>Description</th><th>Amount (RWF)</th></tr></thead><tbody>${expenseRows || "<tr><td colspan='5'>No expense records</td></tr>"}</tbody></table>
          <div class="note">${esc(report.note)}</div><p class="no-print">Use your browser's Print dialog and choose "Save as PDF".</p></body></html>`);
        printWindow.document.close(); printWindow.focus(); printWindow.print();
        setNotice("Printable farm report opened. Choose Save as PDF in the print dialog.");
      }
    } catch (e) {
      if (printWindow && !printWindow.closed) printWindow.close();
      setError(e instanceof Error ? e.message : "Could not export farm report.");
    } finally { setExporting(false); }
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
    <div className="harvest-intel-head"><div><div className="eyebrow">FARM PERFORMANCE</div><h2><Wheat size={19}/> Harvest & Yield Intelligence</h2><p>Record actual harvests and compare recorded crop results over time.</p></div><button type="button" className="crop-risk-refresh" onClick={() => { setLoading(true); Promise.all([loadFarmRecords(), loadFarmComparisons()]).catch(e => setError(e.message)).finally(() => setLoading(false)); }} aria-label="Refresh harvest data"><RefreshCw size={15}/></button></div>
    <div className="harvest-intel-note">Yield is calculated only when the field area has been recorded. Crop-year comparisons use recorded harvests and unique field areas; they are not yield forecasts.</div>
    {farms.length > 0 && <label className="harvest-farm-select">Farm<select value={farmId} onChange={e => changeFarm(e.target.value)}>{farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
    {loading ? <div className="harvest-empty">Loading harvest records…</div> : farms.length === 0 ? <div className="harvest-empty">Add a farm and field to start recording harvests.</div> : <>
      <div className="farm-report-export">
        <div><strong>Farm reports</strong><small>Download your saved harvest and expense records.</small></div>
        <div>
          <button type="button" onClick={() => exportFarmReport("excel")} disabled={exporting}><FileSpreadsheet size={14}/>{exporting ? "Preparing…" : "Excel (CSV)"}</button>
          <button type="button" onClick={() => exportFarmReport("pdf")} disabled={exporting}><Printer size={14}/>PDF report</button>
        </div>
      </div>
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
      <div className="harvest-section-title"><BarChart3 size={15}/> Compare farm performance</div>
      <div className="farm-comparison-panel">
        <div className="farm-comparison-heading"><div><strong>Across your farms, crops and years</strong><small>Compare recorded harvest volume, sales and yield where field area is available.</small></div><button type="button" onClick={loadFarmComparisons} disabled={comparisonLoading}><RefreshCw size={13}/>{comparisonLoading ? "Updating…" : "Refresh"}</button></div>
        {comparisonRows.length > 0 ? <>
          <div className="farm-comparison-filters">
            <label>Year<select value={comparisonYear} onChange={e => setComparisonYear(e.target.value)}><option value="all">All years</option>{comparisonYears.map(year => <option key={year} value={year}>{year}</option>)}</select></label>
            <label>Crop<select value={comparisonCrop} onChange={e => setComparisonCrop(e.target.value)}><option value="all">All crops</option>{comparisonCrops.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
          </div>
          {filteredComparisons.length ? <div className="harvest-table-wrap"><table className="harvest-table"><thead><tr><th>Farm</th><th>Crop</th><th>Year</th><th>Harvest</th><th>Area</th><th>Yield</th><th>Sales</th></tr></thead><tbody>{filteredComparisons.map((row, i) => <tr key={row.farmId + row.crop + row.year + i}><td>{row.farmName}{row.district ? <small className="farm-comparison-district">{row.district}</small> : null}</td><td>{row.crop}</td><td>{row.year}</td><td>{kg(row.quantityKg)} kg</td><td>{row.recordedFieldAreaHectares !== null ? kg(row.recordedFieldAreaHectares) + " ha" : "—"}</td><td>{row.yieldKgPerHectare !== null ? kg(row.yieldKgPerHectare) + " kg/ha" : "Unavailable"}</td><td>{money(row.salesRwf)} RWF</td></tr>)}</tbody></table></div> : <div className="harvest-empty">No records match these filters.</div>}
        </> : <div className="harvest-empty">{comparisonLoading ? "Loading comparisons…" : "Record harvests on more farms or in additional crop years to build comparisons."}</div>}
        <p className="harvest-muted">Comparisons use recorded harvests only. Yield uses unique field areas linked to harvests for each farm, crop and year; it is unavailable when area is missing. Differences in crop variety, growing conditions and record coverage can affect comparisons.</p>
      </div>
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
