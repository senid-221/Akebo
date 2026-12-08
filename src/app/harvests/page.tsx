"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3, Plus, RefreshCw, Wheat } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm={id:string;name:string};
type Field={id:string;name:string;farmId:string;farmName:string;areaHectare:number|null};
type Harvest={id:string;crop:string;quantityKg:string|number;saleAmountRwf:string|number|null;harvestDate:string;yieldKgPerHectare:number|null;field:{id:string;name:string;areaHectare:number|null}};
type Expense={amountRwf:string|number;farmId:string};
type Summary={quantityKg:string;salesRwf:string;count:number};
const money=(v:number|string)=>new Intl.NumberFormat("en-RW",{maximumFractionDigits:0}).format(Number(v||0));
const kg=(v:number|string)=>new Intl.NumberFormat("en",{maximumFractionDigits:1}).format(Number(v||0));
const dateText=(v:string)=>new Date(v).toLocaleDateString("en",{day:"numeric",month:"short",year:"numeric"});
function HarvestContent(){
 const [farms,setFarms]=useState<Farm[]>([]),[farmId,setFarmId]=useState("");
 const [fields,setFields]=useState<Field[]>([]),[harvests,setHarvests]=useState<Harvest[]>([]),[expenses,setExpenses]=useState<Expense[]>([]);
 const [summary,setSummary]=useState<Summary>({quantityKg:"0",salesRwf:"0",count:0});
 const [crop,setCrop]=useState(""),[fieldId,setFieldId]=useState(""),[quantity,setQuantity]=useState(""),[sale,setSale]=useState(""),[harvestDate,setHarvestDate]=useState(new Date().toISOString().slice(0,10));
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[showForm,setShowForm]=useState(false),[error,setError]=useState("");
 async function load(){
  setLoading(true);setError("");
  try{
   const fr=await fetch("/api/farms",{cache:"no-store"});const fd=await fr.json();if(!fr.ok)throw new Error(fd.error||"Could not load farms.");
   const saved:F[]=fd.farms??[];setFarms(saved);
   const [fieldGroups,harvestGroups,expenseGroups]=await Promise.all([
    Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/fields`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load fields.");return (d.fields??[]).map((x:{id:string;name:string;areaHectare:number|null})=>({id:x.id,name:x.name,areaHectare:x.areaHectare,farmId:f.id,farmName:f.name}) as Field);})),
    Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/harvests`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load harvests.");return {harvests:d.harvests??[],summary:d.summary??{quantityKg:"0",salesRwf:"0",count:0}};})),
    Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/expenses`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load expenses.");return (d.expenses??[]).map((x:Omit<Expense,"farmId">)=>({...x,farmId:f.id}));})),
   ]);
   const allHarvests=harvestGroups.flatMap(x=>x.harvests as Harvest[]);
   setFields(fieldGroups.flat());setHarvests(allHarvests);setExpenses(expenseGroups.flat());
   setSummary({quantityKg:harvestGroups.reduce((s,x)=>s+Number(x.summary.quantityKg||0),0).toString(),salesRwf:harvestGroups.reduce((s,x)=>s+Number(x.summary.salesRwf||0),0).toString(),count:harvestGroups.reduce((s,x)=>s+Number(x.summary.count||0),0)});
   if(!farmId&&saved.length)setFarmId(saved[0].id);
  }catch(e){setError(e instanceof Error?e.message:"Could not load harvest records.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 const visibleFields=fields.filter(f=>!farmId||f.farmId===farmId);
 const visibleHarvests=harvests.filter(h=>!farmId||fields.find(f=>f.id===h.field.id)?.farmId===farmId);
 const visibleExpenses=expenses.filter(e=>!farmId||e.farmId===farmId);
 useEffect(()=>{if(visibleFields.length&&!visibleFields.some(f=>f.id===fieldId))setFieldId(visibleFields[0].id);},[farmId,fields,fieldId]);
 const totals=useMemo(()=>{
  const qty=visibleHarvests.reduce((s,h)=>s+Number(h.quantityKg),0);
  const sales=visibleHarvests.reduce((s,h)=>s+Number(h.saleAmountRwf||0),0);
  const saleRecords=visibleHarvests.filter(h=>h.saleAmountRwf!==null&&Number(h.saleAmountRwf)>0);
  const soldKg=saleRecords.reduce((s,h)=>s+Number(h.quantityKg),0);
  const cost=visibleExpenses.reduce((s,e)=>s+Number(e.amountRwf),0);
  return {qty,sales,cost,recordedMargin:sales-cost,salePricePerKg:soldKg>0?sales/soldKg:null,soldKg};
 },[visibleHarvests,visibleExpenses]);
 const cropGroups=useMemo(()=>{
  const map=new Map<string,{crop:string;kg:number;sales:number;count:number;area:Map<string,number>}>();
  for(const h of visibleHarvests){const key=h.crop.toLowerCase();const g=map.get(key)??{crop:h.crop,kg:0,sales:0,count:0,area:new Map<string,number>()};g.kg+=Number(h.quantityKg);g.sales+=Number(h.saleAmountRwf||0);g.count++;if(h.field.areaHectare&&h.field.areaHectare>0)g.area.set(h.field.id,h.field.areaHectare);map.set(key,g);}
  return [...map.values()].map(g=>({ ...g,areaHa:[...g.area.values()].reduce((s,a)=>s+a,0),yieldPerHa:[...g.area.values()].reduce((s,a)=>s+a,0)>0?g.kg/[...g.area.values()].reduce((s,a)=>s+a,0):null })).sort((a,b)=>b.kg-a.kg);
 },[visibleHarvests]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const field=fields.find(f=>f.id===fieldId);if(!field)return;
  setSaving(true);setError("");
  try{
   const r=await fetch(`/api/farms/${field.farmId}/harvests`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fieldId,crop,quantityKg:Number(quantity),saleAmountRwf:sale===""?null:Number(sale),harvestDate:new Date(harvestDate+"T12:00:00").toISOString()})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save harvest.");
   setShowForm(false);setCrop("");setQuantity("");setSale("");await load();
  }catch(err){setError(err instanceof Error?err.message:"Could not save harvest.");}
  finally{setSaving(false);}
 }
 return <main className="akebo-page">
  <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">FARM OPERATIONS</div><h1>Harvest records</h1><p>Track crop output, recorded sales, field productivity and farm-level financial results.</p></div><button className="akebo-primary" onClick={()=>setShowForm(v=>!v)}><Plus size={15}/> Record harvest</button></header>
  <section className="akebo-metrics harvest-metrics">
   <article><span>Harvested output</span><strong>{loading?"—":kg(totals.qty)} kg</strong><small>{loading?"Loading":visibleHarvests.length+" recorded harvest entries"}</small></article>
   <article><span>Recorded sales</span><strong>{loading?"—":money(totals.sales)} RWF</strong><small>Sales entered by the farmer</small></article>
   <article><span>Average sale price</span><strong>{loading||totals.salePricePerKg===null?"—":money(totals.salePricePerKg)+" RWF"}</strong><small>Per kg of harvest with sales recorded</small></article>
   <article><span>Recorded margin</span><strong className={totals.recordedMargin<0?"harvest-negative":""}>{loading?"—":money(totals.recordedMargin)} RWF</strong><small>Recorded sales minus recorded expenses</small></article>
  </section>
  <section className="akebo-farm-panel harvest-toolbar"><label>Farm<select value={farmId} onChange={e=>setFarmId(e.target.value)}><option value="">All farms</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label><button className="akebo-secondary" disabled={loading} onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></section>
  {showForm&&<form className="akebo-form harvest-form" onSubmit={submit}><div className="akebo-panel-head"><div><h2>Record crop harvest</h2><p>Enter measured quantity and actual sale value, if sold.</p></div></div><div className="akebo-form-grid">
   <label>Field<select required value={fieldId} onChange={e=>setFieldId(e.target.value)}><option value="">Select field</option>{visibleFields.map(f=><option key={f.id} value={f.id}>{f.farmName} · {f.name}</option>)}</select></label>
   <label>Crop<input required minLength={2} maxLength={100} value={crop} onChange={e=>setCrop(e.target.value)} placeholder="e.g. Maize"/></label>
   <label>Harvest quantity (kg)<input required type="number" min="0.01" step="any" value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="Total harvested kg"/></label>
   <label>Sale amount (RWF)<input type="number" min="0" step="any" value={sale} onChange={e=>setSale(e.target.value)} placeholder="Optional if not sold yet"/></label>
   <label>Harvest date<input required type="date" value={harvestDate} onChange={e=>setHarvestDate(e.target.value)}/></label>
  </div><div className="akebo-form-actions"><button type="button" className="akebo-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="akebo-primary" disabled={saving||!visibleFields.length}>{saving?"Saving…":"Save harvest"}</button></div>{!visibleFields.length&&<p className="task-help">Create a farm and field before recording harvest.</p>}</form>}
  {error&&<p className="akebo-error" role="alert">{error}</p>}
  {loading?<section className="akebo-farm-panel"><div className="task-empty">Loading harvest and sales records…</div></section>:<>
   <section className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Crop performance</h2><p>Summaries use recorded harvests and unique fields with known area.</p></div><BarChart3 size={18}/></div>
    {cropGroups.length?<div className="harvest-crop-grid">{cropGroups.map(g=><article className="harvest-crop-card" key={g.crop}><div><span>{g.count} harvest {g.count===1?"record":"records"}</span><h3>{g.crop}</h3></div><strong>{kg(g.kg)} kg</strong><div className="harvest-crop-bar"><span style={{width:`${totals.qty>0?g.kg/totals.qty*100:0}%`}}/></div><div className="harvest-crop-meta"><span>Sales: {money(g.sales)} RWF</span><span>{g.yieldPerHa===null?"Area not recorded":kg(g.yieldPerHa)+" kg/ha"}</span></div></article>)}</div>:<div className="task-empty"><Wheat size={20}/><strong>No harvest data yet</strong><span>Record your first harvest to see crop performance.</span></div>}
   </section>
   <section className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Harvest history</h2><p>Recent records for the selected farm.</p></div><Wheat size={18}/></div>
    {visibleHarvests.length?<div className="harvest-table-wrap"><table className="harvest-table"><thead><tr><th>Crop / field</th><th>Date</th><th>Harvest</th><th>Sales</th><th>Yield</th></tr></thead><tbody>{visibleHarvests.map(h=><tr key={h.id}><td><strong>{h.crop}</strong><small>{h.field.name}</small></td><td>{dateText(h.harvestDate)}</td><td>{kg(h.quantityKg)} kg</td><td>{h.saleAmountRwf===null?"Not sold":money(h.saleAmountRwf)+" RWF"}</td><td>{h.yieldKgPerHectare===null?"—":kg(h.yieldKgPerHectare)+" kg/ha"}</td></tr>)}</tbody></table></div>:<div className="task-empty">No harvest records in this farm yet.</div>}
   </section>
  </>}
  <footer className="akebo-page-foot">Financial margin is an indicative farm-level calculation from recorded sales minus recorded expenses; it is not a verified profit statement. Yield uses the recorded field area and does not account for multiple crop cycles or harvested area unless separately recorded. Market prices are not live quotes.</footer>
 </main>;
}
export default function HarvestRecordsPage(){return <AuthShell showWorkspace={false}><HarvestContent/></AuthShell>;}
