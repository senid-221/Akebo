"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Package, Plus, RefreshCw, Wallet } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm={id:string;name:string};
type Field={id:string;name:string;farmId:string;farmName:string};
type InputRecord={id:string;name:string;category:string;unit:string;quantity:number;usedQuantity:number;remainingQuantity:number;unitCostRwf:string;totalCostRwf:string;purchasedAt:string;supplier:string|null;notes:string|null;field:{id:string;name:string}};
type Expense={id:string;category:string;description:string|null;amountRwf:string;expenseDate:string;field:{id:string;name:string}};
type Mode="input"|"expense";
const categories=[["SEEDS","Seeds"],["FERTILIZER","Fertilizer"],["CROP_PROTECTION","Crop protection"],["FUEL","Fuel"],["TOOLS","Tools & equipment"],["IRRIGATION","Irrigation"],["OTHER","Other"]];
const money=(v:number|string)=>new Intl.NumberFormat("en-RW",{maximumFractionDigits:0}).format(Number(v||0));
const dateText=(v:string)=>new Date(v).toLocaleDateString("en",{day:"numeric",month:"short",year:"numeric"});
function InputsContent(){
 const [farms,setFarms]=useState<Farm[]>([]),[farmId,setFarmId]=useState("");
 const [fields,setFields]=useState<Field[]>([]),[inputs,setInputs]=useState<InputRecord[]>([]),[expenses,setExpenses]=useState<Expense[]>([]);
 const [mode,setMode]=useState<Mode>("input"),[showForm,setShowForm]=useState(false);
 const [fieldId,setFieldId]=useState(""),[name,setName]=useState(""),[category,setCategory]=useState("SEEDS"),[unit,setUnit]=useState("kg"),[quantity,setQuantity]=useState(""),[unitCost,setUnitCost]=useState(""),[purchasedAt,setPurchasedAt]=useState(new Date().toISOString().slice(0,10)),[supplier,setSupplier]=useState(""),[notes,setNotes]=useState("");
 const [expenseCategory,setExpenseCategory]=useState("Labour"),[expenseAmount,setExpenseAmount]=useState(""),[expenseDescription,setExpenseDescription]=useState(""),[expenseDate,setExpenseDate]=useState(new Date().toISOString().slice(0,10));
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState("");
 async function load(){
  setLoading(true);setError("");
  try{
   const fr=await fetch("/api/farms",{cache:"no-store"});const fd=await fr.json();if(!fr.ok)throw new Error(fd.error||"Could not load farms.");
   const saved:Farm[]=fd.farms??[];setFarms(saved);
   const [fieldGroups,inputGroups,expenseGroups]=await Promise.all([
    Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/fields`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load fields.");return (d.fields??[]).map((x:{id:string;name:string})=>({id:x.id,name:x.name,farmId:f.id,farmName:f.name}) as Field);})),
    Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/inputs`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load inventory.");return d.inputs??[];})),
    Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/expenses`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load expenses.");return d.expenses??[];})),
   ]);
   setFields(fieldGroups.flat());setInputs(inputGroups.flat());setExpenses(expenseGroups.flat());
   if(!farmId&&saved.length)setFarmId(saved[0].id);
  }catch(e){setError(e instanceof Error?e.message:"Could not load input and cost records.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 const farmFields=fields.filter(f=>!farmId||f.farmId===farmId);
 useEffect(()=>{const opts=fields.filter(f=>!farmId||f.farmId===farmId);if(opts.length&&!opts.some(f=>f.id===fieldId))setFieldId(opts[0].id);},[farmId,fields,fieldId]);
 const visibleInputs=inputs.filter(x=>!farmId||fields.find(f=>f.id===x.field.id)?.farmId===farmId);
 const visibleExpenses=expenses.filter(x=>!farmId||fields.find(f=>f.id===x.field.id)?.farmId===farmId);
 const totals=useMemo(()=>({
  spent:visibleExpenses.reduce((s,e)=>s+Number(e.amountRwf),0),
  stock:visibleInputs.reduce((s,i)=>s+i.remainingQuantity*Number(i.unitCostRwf),0),
  purchased:visibleInputs.reduce((s,i)=>s+Number(i.totalCostRwf),0),
  low:visibleInputs.filter(i=>i.remainingQuantity<=i.quantity*.2).length,
 }),[visibleInputs,visibleExpenses]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!fieldId)return;const field=fields.find(f=>f.id===fieldId);if(!field)return;
  setSaving(true);setError("");
  try{
   const isInput=mode==="input";
   const payload=isInput?{
    fieldId,name,category,unit,quantity:Number(quantity),unitCostRwf:Number(unitCost),purchasedAt:new Date(purchasedAt+"T12:00:00").toISOString(),supplier:supplier||null,notes:notes||null,
   }:{
    fieldId,category:expenseCategory,amountRwf:Number(expenseAmount),description:expenseDescription||null,expenseDate:new Date(expenseDate+"T12:00:00").toISOString(),
   };
   const r=await fetch(`/api/farms/${field.farmId}/${isInput?"inputs":"expenses"}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save record.");
   if(isInput)setInputs(current=>[d.input,...current]);else setExpenses(current=>[d.expense,...current]);
   setName("");setQuantity("");setUnitCost("");setSupplier("");setNotes("");setExpenseAmount("");setExpenseDescription("");setShowForm(false);
  }catch(e){setError(e instanceof Error?e.message:"Could not save record.");}
  finally{setSaving(false);}
 }
 async function updateUsed(item:InputRecord,value:string){
  const used=Number(value);if(!Number.isFinite(used)||used<0||used>item.quantity)return;
  const farm=fields.find(f=>f.id===item.field.id);if(!farm)return;
  setError("");
  try{
   const r=await fetch(`/api/farms/${farm.farmId}/inputs`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({inputId:item.id,usedQuantity:used})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not update stock usage.");
   setInputs(current=>current.map(x=>x.id===item.id?{...x,...d.input,remainingQuantity:d.input.remainingQuantity}:x));
  }catch(e){setError(e instanceof Error?e.message:"Could not update stock usage.");}
 }
 return <main className="akebo-page">
  <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">FARM OPERATIONS</div><h1>Inputs & costs</h1><p>Record purchases, monitor available farm stock and track operating expenses.</p></div><button className="akebo-primary" onClick={()=>{setMode("input");setShowForm(v=>!v);}}><Plus size={15}/> Record purchase</button></header>
  <section className="akebo-metrics input-metrics"><article><span>Recorded expenses</span><strong>{loading?"—":money(totals.spent)} RWF</strong><small>Includes recorded input purchases</small></article><article><span>Purchased inputs</span><strong>{loading?"—":money(totals.purchased)} RWF</strong><small>Recorded purchase value</small></article><article><span>Remaining stock value</span><strong>{loading?"—":money(totals.stock)} RWF</strong><small>Estimated from recorded unit cost</small></article><article><span>Low stock items</span><strong>{loading?"—":totals.low}</strong><small>At or below 20% remaining</small></article></section>
  <section className="akebo-farm-panel input-toolbar"><label>Farm<select value={farmId} onChange={e=>setFarmId(e.target.value)}><option value="">All farms</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label><button className="akebo-secondary" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></section>
  {showForm&&<form className="akebo-form input-form" onSubmit={submit}><div className="akebo-panel-head"><div><h2>{mode==="input"?"Record input purchase":"Record operating expense"}</h2><p>Records are saved against the selected farm field.</p></div><div className="input-mode"><button type="button" className={mode==="input"?"selected":""} onClick={()=>setMode("input")}>Input stock</button><button type="button" className={mode==="expense"?"selected":""} onClick={()=>setMode("expense")}>Other expense</button></div></div>
   <div className="akebo-form-grid"><label>Farm field<select required value={fieldId} onChange={e=>setFieldId(e.target.value)}><option value="">Select field</option>{farmFields.map(f=><option key={f.id} value={f.id}>{f.farmName} · {f.name}</option>)}</select></label>
   {mode==="input"?<>
    <label>Input name<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Maize seed"/></label>
    <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Quantity<input required type="number" min="0.001" step="any" value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="e.g. 25"/></label>
    <label>Unit<input required value={unit} maxLength={30} onChange={e=>setUnit(e.target.value)} placeholder="kg, litre, bag, piece"/></label>
    <label>Unit cost (RWF)<input required type="number" min="0" step="any" value={unitCost} onChange={e=>setUnitCost(e.target.value)} placeholder="Cost per unit"/></label>
    <label>Purchase date<input type="date" value={purchasedAt} onChange={e=>setPurchasedAt(e.target.value)}/></label>
    <label>Supplier<input value={supplier} maxLength={120} onChange={e=>setSupplier(e.target.value)} placeholder="Optional supplier"/></label>
    <label>Notes<input value={notes} maxLength={1000} onChange={e=>setNotes(e.target.value)} placeholder="Optional notes"/></label>
   </>:<>
    <label>Expense category<select value={expenseCategory} onChange={e=>setExpenseCategory(e.target.value)}>{["Labour","Transport","Land preparation","Water & irrigation","Equipment repair","Storage","Other"].map(v=><option key={v}>{v}</option>)}</select></label>
    <label>Amount (RWF)<input required type="number" min="1" step="any" value={expenseAmount} onChange={e=>setExpenseAmount(e.target.value)} placeholder="Amount paid"/></label>
    <label>Expense date<input type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)}/></label>
    <label>Description<input value={expenseDescription} maxLength={1000} onChange={e=>setExpenseDescription(e.target.value)} placeholder="Optional details"/></label>
   </>}
   </div><div className="input-form-total">{mode==="input"&&quantity&&unitCost?<>Estimated purchase total: <strong>{money(Number(quantity)*Number(unitCost))} RWF</strong></>:null}</div>
   <div className="akebo-form-actions"><button type="button" className="akebo-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="akebo-primary" disabled={saving||!farmFields.length}>{saving?"Saving…":"Save record"}</button></div>
   {!farmFields.length&&<p className="task-help">Add a field to one of your farms before recording purchases or expenses.</p>}
  </form>}
  {error&&<p className="akebo-error" role="alert">{error}</p>}
  {loading?<section className="akebo-farm-panel"><div className="akebo-empty">Loading inputs and costs…</div></section>:<>
   <section className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Input inventory</h2><p>Available quantity is calculated from purchased stock minus recorded usage.</p></div><Package size={18}/></div>
    {visibleInputs.length?<div className="input-stock-grid">{visibleInputs.map(item=><article className="input-stock-card" key={item.id}><div className="input-stock-top"><div><span className="input-category">{categories.find(c=>c[0]===item.category)?.[1]??item.category}</span><h3>{item.name}</h3><small>{item.field.name} · Purchased {dateText(item.purchasedAt)}</small></div><strong>{money(item.remainingQuantity)} <small>{item.unit}</small></strong></div><div className="input-progress"><span style={{width:`${Math.min(100,Math.max(0,item.remainingQuantity/item.quantity*100))}%`}}/></div><div className="input-stock-meta"><span>{item.usedQuantity} {item.unit} used of {item.quantity} {item.unit}</span><span>{money(item.remainingQuantity*Number(item.unitCostRwf))} RWF stock value</span></div><label className="input-usage">Update total used ({item.unit})<input type="number" min="0" max={item.quantity} step="any" defaultValue={item.usedQuantity} key={item.id+":"+item.usedQuantity} onBlur={e=>{if(Number(e.target.value)!==item.usedQuantity)void updateUsed(item,e.target.value);}}/></label>{item.supplier&&<small className="input-supplier">Supplier: {item.supplier}</small>}</article>)}</div>:<div className="task-empty">No input purchases recorded for this farm yet.</div>}
   </section>
   <section className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Operating expenses</h2><p>Recent cost records · input purchases are included here.</p></div><Wallet size={18}/></div>{visibleExpenses.length?<div className="input-expense-list">{visibleExpenses.map(e=><article className="input-expense-row" key={e.id}><div><strong>{e.category}</strong><small>{e.field.name} · {dateText(e.expenseDate)}</small>{e.description&&<p>{e.description}</p>}</div><strong>{money(e.amountRwf)} RWF</strong></article>)}</div>:<div className="task-empty">No expense records in this view.</div>}</section>
  </>}
  <footer className="akebo-page-foot">Stock quantities and costs are farmer-entered records, not verified supplier invoices. Recording a purchase automatically adds its purchase value to farm expenses once; updating usage does not create another expense.</footer>
 </main>;
}
export default function InputsCostsPage(){return <AuthShell showWorkspace={false}><InputsContent/></AuthShell>;}
