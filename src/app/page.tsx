import { Activity, Bell, BookOpen, CalendarDays, ChevronRight, CloudSun, Leaf, MapPinned, MessageCircle, Plus, Sprout, Tractor, Wallet, Wheat } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

const nav = [
  { label: "OVERVIEW", items: [{ name: "Dashboard", icon: Activity, active: true }, { name: "My farms", icon: MapPinned }, { name: "Crop Doctor", icon: Leaf }, { name: "AI Advisor", icon: MessageCircle }] },
  { label: "FARM WORK", items: [{ name: "Farm calendar", icon: CalendarDays }, { name: "Inputs & costs", icon: Wallet }, { name: "Harvest & sales", icon: Wheat }] },
  { label: "KNOWLEDGE", items: [{ name: "Learning center", icon: BookOpen }, { name: "Weather & climate", icon: CloudSun }] },
];

function AgasekeMark({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 100 100" role="img" aria-label="AKEBO agaseke icon"><circle cx="50" cy="50" r="45" fill="none" stroke="#c58a42" strokeWidth="4" strokeDasharray="54 14 54 14"/><path d="M27 42 50 23 73 42 68 69Q50 82 32 69Z" fill="#c58a42"/><path d="M32 45 50 31 68 45 64 65Q50 74 36 65Z" fill="#f7f1e6"/><path d="M35 48 65 48M34 56 66 56M37 64 63 64" stroke="#173c31" strokeWidth="4" strokeLinecap="round"/><path d="M27 42 50 23 73 42" fill="none" stroke="#173c31" strokeWidth="5" strokeLinejoin="round"/><path d="M43 24Q50 13 57 24" fill="none" stroke="#173c31" strokeWidth="4" strokeLinecap="round"/></svg>;
}

function Stat({ title, value, note, icon: Icon }: { title: string; value: string; note: string; icon: typeof Leaf }) {
  return <div className="stat"><div className="stathead"><span>{title}</span><span className="staticon"><Icon size={16}/></span></div><div className="statvalue">{value}</div><div className="statnote">{note}</div></div>;
}

function DashboardContent() {
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><AgasekeMark/><div>AKEBO AI<small>AGRICULTURE</small></div></div>
      {nav.map(group => <div className="navgroup" key={group.label}><div className="navlabel">{group.label}</div>{group.items.map(item => <a href="#" className={`navitem ${item.active ? "active" : ""}`} key={item.name}><item.icon size={17}/>{item.name}</a>)}</div>)}
      <div className="sidebarbottom">Smart farming for Rwanda<br/><span>Knowledge in every basket.</span></div>
    </aside>
    <main className="main"><header className="topbar"><div><div className="eyebrow">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date())}</div><h1 className="title">Farm overview</h1><div className="subtitle">Your farm intelligence workspace.</div></div><div className="actions"><button className="pill"><Bell size={15} style={{verticalAlign:"middle",marginRight:7}}/>Notifications</button><div className="profile">AK</div></div></header>
      <section className="hero"><div><div className="eyebrow">WELCOME TO AKEBO AI</div><h2>Grow smarter, every season.</h2><p>Bring your farm records, crop insights and agricultural knowledge together. Start by adding your first farm to unlock personalized planning.</p><div style={{marginTop:18}}><a href="#farm-workspace" className="primary"><Plus size={15} style={{verticalAlign:"middle",marginRight:7}}/>Add your first farm</a></div></div><AgasekeMark className="heroicon"/></section>
      <section className="stats"><Stat title="Registered farms" value="—" note="Add a farm to begin" icon={MapPinned}/><Stat title="Active fields" value="—" note="Fields you manage" icon={Sprout}/><Stat title="Season tasks" value="—" note="Tasks scheduled" icon={CalendarDays}/><Stat title="Farm expenses" value="—" note="Record your inputs" icon={Wallet}/></section>
      <section className="contentgrid"><div className="panel"><div className="panelhead"><div><div className="paneltitle">My farms</div><div className="paneldesc">Your registered farms and fields</div></div><a href="#" className="textlink">Manage farms <ChevronRight size={13} style={{verticalAlign:"middle"}}/></a></div><div className="empty"><Tractor size={28} style={{margin:"0 auto 10px",color:"#73927a"}}/><strong style={{display:"block",color:"#344d3e",marginBottom:5}}>No farm added yet</strong>Register a farm to track fields, crops, tasks and harvests.<div style={{marginTop:14}}><a href="#farm-workspace" className="primary">Create farm</a></div></div></div>
      <div className="panel"><div className="panelhead"><div><div className="paneltitle">Farm tasks</div><div className="paneldesc">Upcoming work</div></div><a href="#" className="textlink">View calendar</a></div><div className="empty"><CalendarDays size={26} style={{margin:"0 auto 10px",color:"#73927a"}}/><strong style={{display:"block",color:"#344d3e",marginBottom:5}}>Your calendar is clear</strong>Add a crop and planting date to plan the season.</div><div className="advisor"><div className="advisorhead"><CloudSun size={16}/> Weather-aware planning</div><p>Weather-based recommendations will appear after a farm location is added and a trusted forecast source is configured.</p></div></div></section>
      <section className="bottomgrid"><div className="panel"><div className="panelhead"><div><div className="paneltitle">AI Agriculture Advisor</div><div className="paneldesc">Ask about crops, soil and farm planning</div></div><span className="staticon"><MessageCircle size={16}/></span></div><div className="empty">Use the interactive AKEBO AI Advisor below to ask questions in Kinyarwanda or English and optionally include a farm you own.</div></div><div className="panel"><div className="panelhead"><div><div className="paneltitle">Crop Doctor</div><div className="paneldesc">Check crop health with a photo</div></div><span className="staticon"><Leaf size={16}/></span></div><div className="empty">Upload a crop photo in the Crop Doctor tool below. The AI will describe visible symptoms and possible causes, not a guaranteed diagnosis.</div></div></section>
      <div style={{marginTop:20,textAlign:"center",fontSize:11,color:"#8b988f"}}>AKEBO AI Agriculture · MVP foundation · Connect your farm to get started</div>
    </main></div>;
}

export default function Home() {
  return <AuthShell><DashboardContent /></AuthShell>;
}
