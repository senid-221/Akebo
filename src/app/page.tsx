"use client";

import { Activity, Bell, CalendarDays, ChevronRight, CloudSun, Leaf, MapPinned, MessageCircle, Plus, Sprout, Tractor, Wallet, Wheat } from "lucide-react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { DiseaseEarlyWarning } from "@/components/disease-early-warning";
import { NationalAgricultureIntelligence } from "@/components/national-agriculture-intelligence";
import { CropRiskForecast } from "@/components/crop-risk-forecast";
import { AgricultureReviewAndNotifications } from "@/components/agriculture-review-notifications";
import { AgricultureAlertCenter } from "@/components/agriculture-alert-center";
import { HarvestYieldIntelligence } from "@/components/harvest-yield-intelligence";

const nav = [
  { label: "WORKSPACE", items: [{ name: "Overview", href: "#dashboard", icon: Activity, active: true }, { name: "My farms & fields", href: "/farms", icon: MapPinned }, { name: "Crop health", href: "/crop-health", icon: Leaf }] },
  { label: "INTELLIGENCE", items: [{ name: "AI Advisor", href: "#ai-workspace", icon: MessageCircle }, { name: "Soil & sensors", href: "/soil", icon: Sprout }, { name: "Weather & climate", href: "/weather", icon: CloudSun }] },
  { label: "FARM OPERATIONS", items: [{ name: "Tasks & calendar", href: "/tasks", icon: CalendarDays }, { name: "Inputs & costs", href: "/inputs-costs", icon: Wallet }, { name: "Harvest records", href: "/harvests", icon: Wheat }] },
];

function AgasekeMark({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 100 100" role="img" aria-label="AKEBO agaseke icon"><circle cx="50" cy="50" r="45" fill="none" stroke="#c58a42" strokeWidth="4" strokeDasharray="54 14 54 14"/><path d="M27 42 50 23 73 42 68 69Q50 82 32 69Z" fill="#c58a42"/><path d="M32 45 50 31 68 45 64 65Q50 74 36 65Z" fill="#f7f1e6"/><path d="M35 48 65 48M34 56 66 56M37 64 63 64" stroke="#173c31" strokeWidth="4" strokeLinecap="round"/><path d="M27 42 50 23 73 42" fill="none" stroke="#173c31" strokeWidth="5" strokeLinejoin="round"/><path d="M43 24Q50 13 57 24" fill="none" stroke="#173c31" strokeWidth="4" strokeLinecap="round"/></svg>;
}

function Stat({ title, value, note, icon: Icon }: { title: string; value: string; note: string; icon: typeof Leaf }) {
  return <div className="stat"><div className="stathead"><span>{title}</span><span className="staticon"><Icon size={16}/></span></div><div className="statvalue">{value}</div><div className="statnote">{note}</div></div>;
}

type DashboardFarm = { id: string; name: string; district: string | null; _count?: { fields: number } };
type DashboardTask = { id: string; title: string; status: string; dueDate: string | null; field?: { name: string } };

function DashboardContent() {
  const [farms, setFarms] = useState<DashboardFarm[]>([]);
  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [expenseTotal, setExpenseTotal] = useState("—");
  const [dashboardLoading, setDashboardLoading] = useState(true);
  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const response = await fetch("/api/farms", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        const savedFarms: DashboardFarm[] = data.farms ?? [];
        if (!active) return;
        setFarms(savedFarms);
        const results = await Promise.all(savedFarms.map(async farm => {
          const [taskResponse, financeResponse] = await Promise.all([
            fetch(`/api/farms/${farm.id}/tasks`, { cache: "no-store" }),
            fetch(`/api/farms/${farm.id}/finance/summary`, { cache: "no-store" }),
          ]);
          const taskData = taskResponse.ok ? await taskResponse.json() : { tasks: [] };
          const financeData = financeResponse.ok ? await financeResponse.json() : null;
          return { tasks: (taskData.tasks ?? []) as DashboardTask[], expense: Number(financeData?.allTime?.expensesRwf ?? 0) };
        }));
        if (!active) return;
        setTasks(results.flatMap(result => result.tasks).filter(task => task.status !== "COMPLETED" && task.status !== "CANCELLED"));
        setExpenseTotal(new Intl.NumberFormat("en-RW", { maximumFractionDigits: 0 }).format(results.reduce((sum, result) => sum + result.expense, 0)));
      } catch { /* Keep dashboard available if farm metrics cannot be loaded. */ }
      finally { if (active) setDashboardLoading(false); }
    }
    loadDashboard();
    return () => { active = false; };
  }, []);
  const fieldCount = farms.reduce((sum, farm) => sum + (farm._count?.fields ?? 0), 0);
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><AgasekeMark/><div>AKEBO AI<small>AGRICULTURE</small></div></div>
      {nav.map(group => <div className="navgroup" key={group.label}><div className="navlabel">{group.label}</div>{group.items.map(item => <a href={item.href} className={`navitem ${item.active ? "active" : ""}` } key={item.name}><item.icon size={17}/>{item.name}</a>)}</div>)}
      <div className="sidebarbottom">Smart farming for Rwanda<br/><span>Knowledge in every basket.</span></div>
    </aside>
    <main className="main" id="dashboard"><header className="topbar"><div><div className="eyebrow">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date())}</div><h1 className="title">Farm overview</h1><div className="subtitle">Your farm intelligence workspace.</div></div><div className="actions"><Link className="pill" href="/notifications"><Bell size={15} style={{verticalAlign:"middle",marginRight:7}}/>Notifications</Link><div className="profile">AK</div></div></header>
      <section className="hero"><div><div className="eyebrow">WELCOME TO AKEBO AI</div><h2>Grow smarter, every season.</h2><p>Bring your farm records, crop insights and agricultural knowledge together. Start by adding your first farm to unlock personalized planning.</p><div style={{marginTop:18}}><a href="#farm-workspace" className="primary"><Plus size={15} style={{verticalAlign:"middle",marginRight:7}}/>Add your first farm</a></div></div><AgasekeMark className="heroicon"/></section>
      <section className="stats"><Stat title="Registered farms" value={dashboardLoading ? "…" : String(farms.length)} note="Farms in your account" icon={MapPinned}/><Stat title="Active fields" value={dashboardLoading ? "…" : String(fieldCount)} note="Fields you manage" icon={Sprout}/><Stat title="Season tasks" value={dashboardLoading ? "…" : String(tasks.length)} note="Open tasks" icon={CalendarDays}/><Stat title="Farm expenses" value={dashboardLoading ? "…" : `${expenseTotal} RWF`} note="Recorded all-time costs" icon={Wallet}/></section>
      <section className="contentgrid"><div className="panel"><div className="panelhead"><div><div className="paneltitle">My farms</div><div className="paneldesc">Your registered farms and fields</div></div><a href="#farm-workspace" className="textlink">Manage farms <ChevronRight size={13} style={{verticalAlign:"middle"}}/></a></div>{dashboardLoading ? <div className="empty">Loading your farm records…</div> : farms.length ? <div className="farm-list">{farms.slice(0,4).map(farm => <div className="farm-list-item" key={farm.id}><div className="farm-list-icon">♧</div><div><strong>{farm.name}</strong><small>{farm.district || "Location not recorded"}</small></div><span>{farm._count?.fields ?? 0} fields</span></div>)}</div> : <div className="empty"><Tractor size={28} style={{margin:"0 auto 10px",color:"#73927a"}}/><strong style={{display:"block",color:"#344d3e",marginBottom:5}}>No farm added yet</strong>Register a farm to track fields, crops, tasks and harvests.<div style={{marginTop:14}}><a href="#farm-workspace" className="primary">Create farm</a></div></div>}</div>
      <div className="panel"><div className="panelhead"><div><div className="paneltitle">Farm tasks</div><div className="paneldesc">Upcoming work</div></div><a href="#farm-workspace" className="textlink">View calendar</a></div>{dashboardLoading ? <div className="empty">Loading upcoming tasks…</div> : tasks.length ? <div className="farm-list">{tasks.slice(0, 5).map(task => <div className="farm-list-item" key={task.id}><div><strong>{task.title}</strong><small>{task.field?.name || "Field"}{task.dueDate ? ` · ${new Date(task.dueDate).toLocaleDateString()}` : " · No due date"}</small></div><span>{task.status.replace("_", " ").toLowerCase()}</span></div>)}</div> : <div className="empty"><CalendarDays size={26} style={{margin:"0 auto 10px",color:"#73927a"}}/><strong style={{display:"block",color:"#344d3e",marginBottom:5}}>Your calendar is clear</strong>Add a crop and planting date to plan the season.</div>}<div className="advisor"><div className="advisorhead"><CloudSun size={16}/> Weather-aware planning</div><p>Check the seven-day district forecast for each farm. Forecasts use the recorded district centre and are not field-level measurements.</p><a href="/weather" className="textlink">Open weather & climate <ChevronRight size={13} style={{verticalAlign:"middle"}}/></a></div></div></section>
      <section className="bottomgrid"><div className="panel"><div className="panelhead"><div><div className="paneltitle">AI Agriculture Advisor</div><div className="paneldesc">Ask about crops, soil and farm planning</div></div><span className="staticon"><MessageCircle size={16}/></span></div><div className="empty">Use the interactive AKEBO AI Advisor below to ask questions in Kinyarwanda or English and optionally include a farm you own.</div></div><div className="panel"><div className="panelhead"><div><div className="paneltitle">Crop Doctor</div><div className="paneldesc">Check crop health with a photo</div></div><span className="staticon"><Leaf size={16}/></span></div><div className="empty">Upload a crop photo in the Crop Doctor tool below. The AI will describe visible symptoms and possible causes, not a guaranteed diagnosis.</div></div></section>
      <div id="farm-intelligence"><AgricultureAlertCenter /><AgricultureReviewAndNotifications /><NationalAgricultureIntelligence /><CropRiskForecast /><HarvestYieldIntelligence /></div>
      <div id="crop-health"><DiseaseEarlyWarning /></div>
      <div style={{marginTop:20,textAlign:"center",fontSize:11,color:"#8b988f"}}>AKEBO AI Agriculture · MVP foundation · Connect your farm to get started</div>
    </main></div>;
}

export default function Home() {
  return <AuthShell><DashboardContent /></AuthShell>;
}
