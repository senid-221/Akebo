"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AgasekeMark } from "@/components/agaseke-mark";
import { AIWorkspace } from "@/components/ai-workspace";
import { Sprout } from "lucide-react";

type User = { id: string; name: string; email: string };
type Farm = { id: string; name: string; district: string | null; sector: string | null; areaHectare: number | null; _count?: { fields: number } };
type Field = { id: string; name: string; areaHectare: number | null; soilType: string | null; cropCycles: { id: string; crop: string; variety: string | null; status: string; plantingDate: string | null; expectedHarvestDate: string | null }[] };
type FarmTask = { id: string; title: string; description: string | null; dueDate: string | null; status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"; fieldId: string; field?: { id: string; name: string } };
type FarmExpense = { id: string; category: string; description: string | null; amountRwf: string; expenseDate: string; fieldId: string; field?: { id: string; name: string } };
type FarmHarvest = { id: string; crop: string; quantityKg: string; saleAmountRwf: string | null; harvestDate: string; fieldId: string; field?: { id: string; name: string } };

export function AuthShell({ children, showWorkspace = true, showFarmWorkspace = showWorkspace, showAIWorkspace = showWorkspace }: { children: ReactNode; showWorkspace?: boolean; showFarmWorkspace?: boolean; showAIWorkspace?: boolean }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<"loading" | "signed-out" | "signed-in" | "error">("loading");
  const [mode, setMode] = useState<"login" | "register" | "forgot">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verificationNeeded, setVerificationNeeded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then(async response => {
      if (response.status === 401) { setStatus("signed-out"); return; }
      if (!response.ok) throw new Error("Could not connect to the AKEBO database.");
      const data = await response.json();
      if (data.user) { setUser(data.user); setStatus("signed-in"); }
      else setStatus("signed-out");
    }).catch(() => { setError("Database or server is not ready. Please check the deployment environment."); setStatus("error"); });
  }, []);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const endpoint = mode === "register" ? "register" : mode === "forgot" ? "forgot-password" : "login";
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "register" ? { name, email, password } : mode === "forgot" ? { email } : { email, password }),
      });
      const data = await response.json();
      if (!response.ok) { setVerificationNeeded(data.code === "EMAIL_NOT_VERIFIED" || (mode === "register" && response.status === 503)); throw new Error(data.error || "Authentication failed."); }
      if (mode === "register" || mode === "forgot") { setNotice(data.message || "Please check your email."); setPassword(""); setMode("login"); return; }
      setUser(data.user); setStatus("signed-in"); setPassword("");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not sign in."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    try { await fetch("/api/auth/logout", { method: "POST" }); } finally { setUser(null); setStatus("signed-out"); }
  }

  if (status === "loading") return <div className="auth-loading"><AgasekeMark/><span>Loading AKEBO…</span></div>;
  if (status === "error") return <div className="auth-screen"><div className="auth-card"><AgasekeMark/><h1>AKEBO AI Agriculture</h1><p className="auth-muted">{error}</p><button className="auth-submit" onClick={() => location.reload()}>Retry connection</button></div></div>;
  if (status === "signed-out") return <div className="auth-screen"><div className="auth-card"><AgasekeMark/><div className="auth-eyebrow">SMART FARMING FOR RWANDA</div><h1>{mode === "register" ? "Create your farmer account" : mode === "forgot" ? "Reset your password" : "Welcome back"}</h1><p className="auth-muted">Your farms, crop records and agriculture assistant in one secure workspace.</p>{notice && <p className="auth-muted">{notice}</p>}<form onSubmit={submitAuth} className="auth-form">{mode === "register" && <label>Full name<input value={name} onChange={e => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} placeholder="Your name"/></label>}<label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required maxLength={254} placeholder="you@example.com"/></label>{mode !== "forgot" && <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 10 : 1} maxLength={128} placeholder={mode === "register" ? "At least 10 characters" : "Your password"}/></label>}{error && <p className="auth-error">{error}</p>}<button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}</button></form>{mode === "login" && <p className="auth-switch"><button onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>Forgot password?</button></p>}{verificationNeeded && <button className="auth-submit compact" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { const response = await fetch("/api/auth/resend-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not resend link."); setNotice(data.message); setVerificationNeeded(false); } catch (err) { setError(err instanceof Error ? err.message : "Could not resend link."); } finally { setBusy(false); } }}>Resend verification email</button>}<p className="auth-switch">{mode === "register" ? "Already have an account?" : "New to AKEBO?"} <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); setNotice(""); setVerificationNeeded(false); }}> {mode === "register" ? "Sign in" : "Create account"}</button></p></div></div>;

  return <><div className="accountbar"><span>Signed in as <strong>{user?.name}</strong><small>{user?.email}</small></span><nav className="accountbar-nav" aria-label="AKEBO workspaces"><Link href="/" className={pathname === "/" ? "active" : ""} aria-current={pathname === "/" ? "page" : undefined}>Overview</Link><Link href="/farms" className={pathname === "/farms" ? "active" : ""} aria-current={pathname === "/farms" ? "page" : undefined}>Farms</Link><Link href="/farm-workspace" className={pathname === "/farm-workspace" ? "active" : ""} aria-current={pathname === "/farm-workspace" ? "page" : undefined}>Workspace</Link><Link href="/ai-advisor" className={pathname === "/ai-advisor" ? "active" : ""} aria-current={pathname === "/ai-advisor" ? "page" : undefined}>AI Advisor</Link><Link href="/crop-health" className={pathname === "/crop-health" ? "active" : ""} aria-current={pathname === "/crop-health" ? "page" : undefined}>Crop health</Link><Link href="/soil" className={pathname === "/soil" ? "active" : ""} aria-current={pathname === "/soil" ? "page" : undefined}>Soil</Link><Link href="/soil-inspector" className={pathname === "/soil-inspector" ? "active" : ""} aria-current={pathname === "/soil-inspector" ? "page" : undefined}>Soil Inspector</Link><Link href="/weather" className={pathname === "/weather" ? "active" : ""} aria-current={pathname === "/weather" ? "page" : undefined}>Weather</Link><Link href="/intelligence" className={pathname === "/intelligence" ? "active" : ""} aria-current={pathname === "/intelligence" ? "page" : undefined}>Intelligence</Link><Link href="/tasks" className={pathname === "/tasks" ? "active" : ""} aria-current={pathname === "/tasks" ? "page" : undefined}>Tasks</Link><Link href="/inputs-costs" className={pathname === "/inputs-costs" ? "active" : ""} aria-current={pathname === "/inputs-costs" ? "page" : undefined}>Costs</Link><Link href="/harvests" className={pathname === "/harvests" ? "active" : ""} aria-current={pathname === "/harvests" ? "page" : undefined}>Harvests</Link><Link href="/alerts" className={pathname === "/alerts" ? "active" : ""} aria-current={pathname === "/alerts" ? "page" : undefined}>Alerts</Link><Link href="/notifications" className={pathname === "/notifications" ? "active" : ""} aria-current={pathname === "/notifications" ? "page" : undefined}>Notifications</Link><Link href="/yield-intelligence" className={pathname === "/yield-intelligence" ? "active" : ""} aria-current={pathname === "/yield-intelligence" ? "page" : undefined}>Yield</Link></nav><button onClick={signOut}>Sign out</button></div>{children}{showFarmWorkspace ? <FarmWorkspace/> : null}{showAIWorkspace ? <AIWorkspace/> : null}</>;
}

function FarmWorkspace() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [area, setArea] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedFarm, setSelectedFarm] = useState<Farm | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [fieldName, setFieldName] = useState("");
  const [fieldArea, setFieldArea] = useState("");
  const [cropNames, setCropNames] = useState<Record<string, string>>({});
  const [fieldError, setFieldError] = useState("");
  const [fieldSaving, setFieldSaving] = useState(false);
  const [tasks, setTasks] = useState<FarmTask[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskFieldId, setTaskFieldId] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskSaving, setTaskSaving] = useState(false);
  const [expenses, setExpenses] = useState<FarmExpense[]>([]);
  const [expenseCategory, setExpenseCategory] = useState("Seeds");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseFieldId, setExpenseFieldId] = useState("");
  const [expenseDate, setExpenseDate] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [harvests, setHarvests] = useState<FarmHarvest[]>([]);
  const [harvestCrop, setHarvestCrop] = useState("");
  const [harvestQuantity, setHarvestQuantity] = useState("");
  const [harvestSale, setHarvestSale] = useState("");
  const [harvestFieldId, setHarvestFieldId] = useState("");
  const [harvestDate, setHarvestDate] = useState("");
  const [recordSaving, setRecordSaving] = useState(false);

  async function loadFarms() {
    const response = await fetch("/api/farms", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load your farms.");
    setFarms(data.farms ?? []);
  }

  useEffect(() => { loadFarms().catch(err => setError(err.message)).finally(() => setLoading(false)); }, []);

  async function manageFarm(farm: Farm) {
    setSelectedFarm(farm); setFieldError(""); setFieldsLoading(true);
    try {
      const response = await fetch(`/api/farms/${farm.id}/fields`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load fields.");
      setFields(data.fields ?? []);
      const taskResponse = await fetch(`/api/farms/${farm.id}/tasks`, { cache: "no-store" });
      const taskData = await taskResponse.json();
      if (!taskResponse.ok) throw new Error(taskData.error || "Could not load farm tasks.");
      setTasks(taskData.tasks ?? []);
      setTaskFieldId(data.fields?.[0]?.id ?? "");
      const [expenseResponse, harvestResponse] = await Promise.all([fetch(`/api/farms/${farm.id}/expenses`, { cache: "no-store" }), fetch(`/api/farms/${farm.id}/harvests`, { cache: "no-store" })]);
      const [expenseData, harvestData] = await Promise.all([expenseResponse.json(), harvestResponse.json()]);
      if (!expenseResponse.ok) throw new Error(expenseData.error || "Could not load expenses.");
      if (!harvestResponse.ok) throw new Error(harvestData.error || "Could not load harvest records.");
      setExpenses(expenseData.expenses ?? []); setHarvests(harvestData.harvests ?? []);
      setExpenseFieldId(data.fields?.[0]?.id ?? ""); setHarvestFieldId(data.fields?.[0]?.id ?? "");
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not load fields."); }
    finally { setFieldsLoading(false); }
  }

  async function createField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedFarm) return;
    setFieldError(""); setFieldSaving(true);
    try {
      const response = await fetch(`/api/farms/${selectedFarm.id}/fields`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: fieldName, areaHectare: fieldArea ? Number(fieldArea) : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save field.");
      setFields(current => [data.field, ...current]); setFieldName(""); setFieldArea("");
      setFarms(current => current.map(f => f.id === selectedFarm.id ? { ...f, _count: { fields: (f._count?.fields ?? 0) + 1 } } : f));
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not save field."); }
    finally { setFieldSaving(false); }
  }

  async function createCrop(event: FormEvent<HTMLFormElement>, field: Field) {
    event.preventDefault(); if (!selectedFarm) return;
    const crop = (cropNames[field.id] ?? "").trim(); if (!crop) return;
    setFieldError(""); setFieldSaving(true);
    try {
      const response = await fetch(`/api/farms/${selectedFarm.id}/fields/${field.id}/crop-cycles`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ crop, status: "ACTIVE" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save crop.");
      setFields(current => current.map(item => item.id === field.id ? { ...item, cropCycles: [data.cropCycle, ...(item.cropCycles ?? [])] } : item));
      setCropNames(current => ({ ...current, [field.id]: "" }));
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not save crop."); }
    finally { setFieldSaving(false); }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedFarm || !taskFieldId) return;
    setFieldError(""); setTaskSaving(true);
    try {
      const response = await fetch(`/api/farms/${selectedFarm.id}/tasks`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fieldId: taskFieldId, title: taskTitle, description: taskDescription || null, dueDate: taskDueDate ? new Date(`${taskDueDate}T12:00:00`).toISOString() : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save task.");
      setTasks(current => [data.task, ...current]); setTaskTitle(""); setTaskDescription(""); setTaskDueDate("");
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not save task."); }
    finally { setTaskSaving(false); }
  }

  async function changeTaskStatus(task: FarmTask, status: FarmTask["status"]) {
    if (!selectedFarm) return;
    setFieldError("");
    try {
      const response = await fetch(`/api/farms/${selectedFarm.id}/tasks`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId: task.id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update task.");
      setTasks(current => current.map(item => item.id === task.id ? { ...item, ...data.task } : item));
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not update task."); }
  }

  async function createExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedFarm || !expenseFieldId) return;
    setFieldError(""); setRecordSaving(true);
    try {
      const response = await fetch(`/api/farms/${selectedFarm.id}/expenses`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fieldId: expenseFieldId, category: expenseCategory, amountRwf: Number(expenseAmount), description: expenseDescription || null, expenseDate: expenseDate ? new Date(`${expenseDate}T12:00:00`).toISOString() : undefined }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save expense.");
      setExpenses(current => [data.expense, ...current]); setExpenseAmount(""); setExpenseDescription(""); setExpenseDate("");
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not save expense."); }
    finally { setRecordSaving(false); }
  }

  async function createHarvest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selectedFarm || !harvestFieldId) return;
    setFieldError(""); setRecordSaving(true);
    try {
      const response = await fetch(`/api/farms/${selectedFarm.id}/harvests`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fieldId: harvestFieldId, crop: harvestCrop, quantityKg: Number(harvestQuantity), saleAmountRwf: harvestSale ? Number(harvestSale) : null, harvestDate: harvestDate ? new Date(`${harvestDate}T12:00:00`).toISOString() : undefined }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not save harvest.");
      setHarvests(current => [data.harvest, ...current]); setHarvestCrop(""); setHarvestQuantity(""); setHarvestSale(""); setHarvestDate("");
    } catch (err) { setFieldError(err instanceof Error ? err.message : "Could not save harvest."); }
    finally { setRecordSaving(false); }
  }

  async function createFarm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    try {
      const response = await fetch("/api/farms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, district: district || null, areaHectare: area ? Number(area) : null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create farm.");
      setFarms(current => [data.farm, ...current]); setName(""); setDistrict(""); setArea(""); setShowForm(false);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create farm."); }
    finally { setSaving(false); }
  }

  return <section className="farm-workspace" id="farm-workspace"><div className="farm-workspace-head"><div><div className="auth-eyebrow">YOUR AGRICULTURE RECORDS</div><h2>My farms</h2><p>Saved in your account. Only you can access your farm records.</p></div><button className="auth-submit compact" onClick={() => setShowForm(v => !v)}>{showForm ? "Cancel" : "+ Add farm"}</button></div>{showForm && <form className="farm-form" onSubmit={createFarm}><label>Farm name<input value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={120} placeholder="e.g. Umurima wanjye"/></label><label>District<input value={district} onChange={e => setDistrict(e.target.value)} maxLength={100} placeholder="District"/></label><label>Area (hectares)<input type="number" min="0.01" max="100000" step="0.01" value={area} onChange={e => setArea(e.target.value)} placeholder="Optional"/></label><button className="auth-submit compact" disabled={saving}>{saving ? "Saving…" : "Save farm"}</button></form>}{error && <p className="auth-error">{error}</p>}{loading ? <p className="auth-muted">Loading your farms…</p> : farms.length ? <div className="farm-list">{farms.map(farm => <div className="farm-list-item" key={farm.id}><div className="farm-list-icon" aria-hidden="true"><Sprout size={20} strokeWidth={1.8}/></div><div><strong>{farm.name}</strong><small>{[farm.district, farm.sector].filter(Boolean).join(" · ") || "Location not added"}{farm.areaHectare ? ` · ${farm.areaHectare} ha` : ""}</small></div><span>{farm._count?.fields ?? 0} fields</span><button className="auth-submit compact" type="button" onClick={() => manageFarm(farm)}>Manage</button></div>)}</div> : <div className="farm-empty">No farms saved yet. Add your first farm to begin recording crops and farm activities.</div>}{selectedFarm && <div className="field-manager" id="farm-fields"><div className="farm-workspace-head"><div><h3>{selectedFarm.name} · Fields & crops</h3><p>Keep planting records connected to this farm.</p></div><button type="button" className="auth-submit compact" onClick={() => setSelectedFarm(null)}>Close</button></div><form className="farm-form" onSubmit={createField}><label>Field name<input value={fieldName} onChange={e => setFieldName(e.target.value)} required minLength={2} maxLength={120} placeholder="e.g. Field A"/></label><label>Area (ha)<input type="number" min="0.01" step="0.01" value={fieldArea} onChange={e => setFieldArea(e.target.value)} placeholder="Optional"/></label><button className="auth-submit compact" disabled={fieldSaving}>{fieldSaving ? "Saving…" : "Add field"}</button></form>{fieldError && <p className="auth-error">{fieldError}</p>}{fieldsLoading ? <p className="auth-muted">Loading fields…</p> : fields.length ? <div className="farm-list">{fields.map(field => <article className="farm-list-item field-record" key={field.id}><div><strong>{field.name}</strong><small>{field.areaHectare ? `${field.areaHectare} ha` : "Area not recorded"}{field.soilType ? ` · ${field.soilType}` : ""}</small>{field.cropCycles?.length ? <small>Crop records: {field.cropCycles.map(c => `${c.crop} · ${c.status}`).join(", ")}</small> : <small>No crop recorded yet</small>}<form className="crop-inline-form" onSubmit={event => createCrop(event, field)}><input value={cropNames[field.id] ?? ""} onChange={e => setCropNames(current => ({ ...current, [field.id]: e.target.value }))} placeholder="Crop name" minLength={2} maxLength={100} required/><button className="auth-submit compact" disabled={fieldSaving}>{fieldSaving ? "…" : "Add crop"}</button></form></div></article>)}</div> : <div className="farm-empty">No fields added to this farm yet.</div>}<div className="task-manager" id="task-calendar">
<div className="farm-workspace-head"><div><h3>Farm task planner</h3><p>Plan field work and track its progress.</p></div></div>
<form className="farm-form task-form" onSubmit={createTask}>
<label>Task title<input value={taskTitle} onChange={e => setTaskTitle(e.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Prepare soil"/></label>
<label>Field<select value={taskFieldId} onChange={e => setTaskFieldId(e.target.value)} required><option value="">Choose field</option>{fields.map(field => <option key={field.id} value={field.id}>{field.name}</option>)}</select></label>
<label>Due date<input type="date" value={taskDueDate} onChange={e => setTaskDueDate(e.target.value)}/></label>
<label>Notes<input value={taskDescription} onChange={e => setTaskDescription(e.target.value)} maxLength={2000} placeholder="Optional details"/></label>
<button className="auth-submit compact" disabled={taskSaving || !fields.length}>{taskSaving ? "Saving…" : "Add task"}</button>
</form>
{tasks.length ? <div className="task-record-list">{tasks.map(task => <div className="task-record" key={task.id}><div className="task-record-info"><strong>{task.title}</strong><small>{task.field?.name ?? fields.find(field => field.id === task.fieldId)?.name ?? "Field"}{task.dueDate ? ` · Due ${new Date(task.dueDate).toLocaleDateString()}` : ""}</small>{task.description && <small>{task.description}</small>}</div><select aria-label={`Status for ${task.title}`} value={task.status} onChange={e => changeTaskStatus(task, e.target.value as FarmTask["status"])}><option value="PENDING">Pending</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></div>)}</div> : <div className="farm-empty">{fields.length ? "No tasks scheduled. Add a task to plan work on your fields." : "Add a field first to schedule farm tasks."}</div>}
<div className="farm-record-panels">
<section className="task-manager" id="farm-expenses"><h3>Farm expenses</h3><p className="auth-muted">Track inputs and operating costs in RWF.</p>
<form className="farm-form record-form" onSubmit={createExpense}>
<label>Category<select value={expenseCategory} onChange={e => setExpenseCategory(e.target.value)}><option>Seeds</option><option>Fertilizer</option><option>Pesticides</option><option>Labor</option><option>Irrigation</option><option>Transport</option><option>Equipment</option><option>Other</option></select></label>
<label>Field<select value={expenseFieldId} onChange={e => setExpenseFieldId(e.target.value)} required><option value="">Choose field</option>{fields.map(field => <option key={field.id} value={field.id}>{field.name}</option>)}</select></label>
<label>Amount (RWF)<input type="number" min="1" step="1" value={expenseAmount} onChange={e => setExpenseAmount(e.target.value)} required/></label>
<label>Date<input type="date" value={expenseDate} onChange={e => setExpenseDate(e.target.value)}/></label>
<label>Notes<input value={expenseDescription} onChange={e => setExpenseDescription(e.target.value)} maxLength={1000}/></label>
<button className="auth-submit compact" disabled={recordSaving || !fields.length}>{recordSaving ? "Saving…" : "Record expense"}</button>
</form>
<div className="record-total"><span>Recorded costs</span><strong>{expenses.reduce((sum,item)=>sum+Number(item.amountRwf),0).toLocaleString()} RWF</strong></div>
{expenses.slice(0,8).map(item=><div className="task-record" key={item.id}><div className="task-record-info"><strong>{item.category} · {Number(item.amountRwf).toLocaleString()} RWF</strong><small>{item.field?.name ?? fields.find(f=>f.id===item.fieldId)?.name ?? "Field"} · {new Date(item.expenseDate).toLocaleDateString()}</small>{item.description && <small>{item.description}</small>}</div></div>)}
</section>
<section className="task-manager" id="harvest-records"><h3>Harvest records</h3><p className="auth-muted">Record harvested quantities and sales.</p>
<form className="farm-form record-form" onSubmit={createHarvest}>
<label>Crop<input value={harvestCrop} onChange={e=>setHarvestCrop(e.target.value)} required minLength={2} maxLength={100} placeholder="e.g. Maize"/></label>
<label>Field<select value={harvestFieldId} onChange={e=>setHarvestFieldId(e.target.value)} required><option value="">Choose field</option>{fields.map(field=><option key={field.id} value={field.id}>{field.name}</option>)}</select></label>
<label>Quantity (kg)<input type="number" min="0.01" step="0.01" value={harvestQuantity} onChange={e=>setHarvestQuantity(e.target.value)} required/></label>
<label>Sales (RWF)<input type="number" min="0" step="1" value={harvestSale} onChange={e=>setHarvestSale(e.target.value)} placeholder="Optional"/></label>
<label>Harvest date<input type="date" value={harvestDate} onChange={e=>setHarvestDate(e.target.value)}/></label>
<button className="auth-submit compact" disabled={recordSaving || !fields.length}>{recordSaving ? "Saving…" : "Record harvest"}</button>
</form>
<div className="record-total"><span>Total harvested</span><strong>{harvests.reduce((sum,item)=>sum+Number(item.quantityKg),0).toLocaleString()} kg</strong></div>
{harvests.slice(0,8).map(item=><div className="task-record" key={item.id}><div className="task-record-info"><strong>{item.crop} · {Number(item.quantityKg).toLocaleString()} kg</strong><small>{item.field?.name ?? fields.find(f=>f.id===item.fieldId)?.name ?? "Field"} · {new Date(item.harvestDate).toLocaleDateString()}</small>{item.saleAmountRwf && <small>Sales: {Number(item.saleAmountRwf).toLocaleString()} RWF</small>}</div></div>)}
</section></div></div></div>}</section>;
}
