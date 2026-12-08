"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Plus, RefreshCw } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

type Farm={id:string;name:string;district:string|null};
type Field={id:string;name:string;farmId:string;farmName:string};
type Task={id:string;title:string;description:string|null;status:"PENDING"|"IN_PROGRESS"|"COMPLETED"|"CANCELLED";dueDate:string|null;field:{id:string;name:string}};
const active=(t:Task)=>t.status!=="COMPLETED"&&t.status!=="CANCELLED";
const dayKey=(value:string)=>{const d=new Date(value);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
const dateLabel=(value:string)=>new Date(value+"T12:00:00").toLocaleDateString("en",{weekday:"short",day:"numeric",month:"short"});
function TasksContent(){
 const [farms,setFarms]=useState<Farm[]>([]),[farmId,setFarmId]=useState("");
 const [fields,setFields]=useState<Field[]>([]),[tasks,setTasks]=useState<Task[]>([]);
 const [fieldId,setFieldId]=useState(""),[title,setTitle]=useState(""),[description,setDescription]=useState(""),[dueDate,setDueDate]=useState("");
 const [showForm,setShowForm]=useState(false),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[filter,setFilter]=useState<"ALL"|"PENDING"|"IN_PROGRESS"|"COMPLETED">("ALL");
 async function load(){
  setLoading(true);setError("");
  try{
   const fr=await fetch("/api/farms",{cache:"no-store"});const fd=await fr.json();if(!fr.ok)throw new Error(fd.error||"Could not load farms.");
   const saved:Farm[]=fd.farms??[];setFarms(saved);
   const fieldResults=await Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/fields`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load fields.");return (d.fields??[]).map((x: {id:string;name:string})=>({id:x.id,name:x.name,farmId:f.id,farmName:f.name}) as Field);}));
   const taskResults=await Promise.all(saved.map(async f=>{const r=await fetch(`/api/farms/${f.id}/tasks`,{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load tasks.");return d.tasks??[];}));
   setFields(fieldResults.flat());setTasks(taskResults.flat());
   if(!farmId&&saved.length)setFarmId(saved[0].id);
   if(!fieldId&&fieldResults.flat().length)setFieldId(fieldResults.flat()[0].id);
  }catch(e){setError(e instanceof Error?e.message:"Could not load farm calendar.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 const farmFields=fields.filter(f=>!farmId||f.farmId===farmId);
 useEffect(()=>{const options=fields.filter(f=>!farmId||f.farmId===farmId);if(options.length&&!options.some(f=>f.id===fieldId))setFieldId(options[0].id);},[farmId,fields,fieldId]);
 const visible=tasks.filter(t=>(!farmId||fields.find(f=>f.id===t.field.id)?.farmId===farmId)&&(filter==="ALL"||t.status===filter));
 const now=new Date();const today=dayKey(now.toISOString());
 const open=visible.filter(active),overdue=open.filter(t=>t.dueDate&&dayKey(t.dueDate)<today),dueToday=open.filter(t=>t.dueDate&&dayKey(t.dueDate)===today),upcoming=open.filter(t=>t.dueDate&&dayKey(t.dueDate)>today);
 const schedule=useMemo(()=>{const map=new Map<string,Task[]>();for(const t of visible){if(!t.dueDate)continue;const k=dayKey(t.dueDate);map.set(k,[...(map.get(k)??[]),t]);}return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0]));},[visible]);
 async function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!fieldId||!title.trim())return;setSaving(true);setError("");
  try{
   const selected=fields.find(f=>f.id===fieldId);if(!selected)throw new Error("Choose a valid field.");
   const r=await fetch(`/api/farms/${selected.farmId}/tasks`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fieldId,title:title.trim(),description:description.trim()||null,dueDate:dueDate?new Date(dueDate+"T12:00:00").toISOString():null})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save task.");
   setTasks(current=>[...current,{...d.task,field:{id:selected.id,name:selected.name}}]);setTitle("");setDescription("");setDueDate("");setShowForm(false);
  }catch(e){setError(e instanceof Error?e.message:"Could not save task.");}finally{setSaving(false);}
 }
 async function updateStatus(task:Task,status:Task["status"]){
  const farm=fields.find(f=>f.id===task.field.id);if(!farm)return;
  setError("");
  try{const r=await fetch(`/api/farms/${farm.farmId}/tasks`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({taskId:task.id,status})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not update task.");setTasks(current=>current.map(t=>t.id===task.id?{...t,status}:t));}
  catch(e){setError(e instanceof Error?e.message:"Could not update task.");}
 }
 const card=(task:Task)=><article className="task-item" key={task.id}><div className="task-item-main"><strong>{task.title}</strong><small>{task.field.name}{task.dueDate?` · ${dateLabel(dayKey(task.dueDate))}`:" · No due date"}</small>{task.description&&<p>{task.description}</p>}</div><div className="task-item-actions"><span className={`task-status ${task.status.toLowerCase()}`}>{task.status.replace("_"," ").toLowerCase()}</span>{active(task)&&<select aria-label={`Update ${task.title} status`} value={task.status} onChange={e=>void updateStatus(task,e.target.value as Task["status"])}><option value="PENDING">Pending</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select>}</div></article>;
 return <main className="akebo-page">
  <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">FARM OPERATIONS</div><h1>Tasks & calendar</h1><p>Plan field work, track due dates and record completed activities.</p></div><button className="akebo-primary" onClick={()=>setShowForm(v=>!v)}><Plus size={15}/> Add task</button></header>
  <section className="akebo-metrics task-metrics"><article><span>Open tasks</span><strong>{loading?"—":open.length}</strong><small>Not yet completed</small></article><article><span>Overdue</span><strong>{loading?"—":overdue.length}</strong><small>Past recorded due date</small></article><article><span>Due today</span><strong>{loading?"—":dueToday.length}</strong><small>Scheduled for today</small></article><article><span>Upcoming</span><strong>{loading?"—":upcoming.length}</strong><small>Future dated tasks</small></article></section>
  <section className="akebo-farm-panel task-toolbar"><label>Farm<select value={farmId} onChange={e=>setFarmId(e.target.value)}><option value="">All farms</option>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label><label>Status<select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="ALL">All tasks</option><option value="PENDING">Pending</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option></select></label><button className="akebo-secondary" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></section>
  {showForm&&<form className="akebo-form" onSubmit={create}><h2>Create farm task</h2><div className="akebo-form-grid"><label>Farm field<select required value={fieldId} onChange={e=>setFieldId(e.target.value)}><option value="">Select field</option>{farmFields.map(f=><option key={f.id} value={f.id}>{f.farmName} · {f.name}</option>)}</select></label><label>Task title<input required minLength={2} maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Inspect maize field"/></label><label>Due date<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label><label>Description<input maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Optional notes"/></label></div><div className="akebo-form-actions"><button type="button" className="akebo-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="akebo-primary" disabled={saving||!farmFields.length}>{saving?"Saving…":"Save task"}</button></div>{!farmFields.length&&<p className="task-help">Add a field to one of your farms before creating a task.</p>}</form>}
  {error&&<p className="akebo-error" role="alert">{error}</p>}
  {loading?<section className="akebo-farm-panel"><div className="akebo-empty">Loading farm tasks…</div></section>:<>
   <section className="task-layout"><div className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Priority follow-up</h2><p>Tasks needing attention first</p></div><Clock3 size={18}/></div>{overdue.length?overdue.map(card):<div className="task-empty">No overdue tasks in this view.</div>}{dueToday.length>0&&<><h3 className="task-subhead">Due today</h3>{dueToday.map(card)}</>}</div>
   <div className="akebo-farm-panel"><div className="akebo-panel-head"><div><h2>Upcoming schedule</h2><p>Tasks grouped by recorded due date</p></div><CalendarDays size={18}/></div>{schedule.length?schedule.map(([date,items])=><div className="task-day" key={date}><div className="task-day-date">{dateLabel(date)}</div>{items.map(card)}</div>):<div className="task-empty">No dated tasks to display.</div>}</div></section>
   <section className="akebo-farm-panel task-all"><div className="akebo-panel-head"><div><h2>All tasks</h2><p>{visible.length} record(s) in this view</p></div></div>{visible.length?visible.map(card):<div className="task-empty"><CheckCircle2 size={24}/><strong>No tasks found</strong><span>Create a task to start planning work on your fields.</span></div>}</section>
  </>}
  <footer className="akebo-page-foot">Tasks are farmer-entered plans. AKEBO does not automatically infer crop operations or apply pesticide/fertilizer schedules without verified local agronomic guidance.</footer>
 </main>;
}
export default function TasksPage(){return <AuthShell showWorkspace={false}><TasksContent/></AuthShell>;}
