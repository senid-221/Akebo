"use client";

import Link from "next/link";
import { ArrowLeft, Wheat } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { HarvestYieldIntelligence } from "@/components/harvest-yield-intelligence";

function YieldIntelligencePageContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Dashboard</Link><div className="akebo-eyebrow">HARVEST ANALYSIS</div><h1>Harvest & yield intelligence</h1><p>Understand recorded harvest quantities and available yield evidence.</p></div><div className="akebo-page-symbol"><Wheat size={22}/></div></header>
    <HarvestYieldIntelligence/>
    <footer className="akebo-page-foot">Analysis is based on records entered in AKEBO; missing records are not estimated as actual harvests.</footer>
  </main>;
}
export default function YieldIntelligencePage() { return <AuthShell showWorkspace={false}><YieldIntelligencePageContent/></AuthShell>; }
