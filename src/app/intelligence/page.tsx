"use client";

import Link from "next/link";
import { ArrowLeft, ChartColumn } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { NationalAgricultureIntelligence } from "@/components/national-agriculture-intelligence";
import { CropRiskForecast } from "@/components/crop-risk-forecast";

function IntelligencePageContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Dashboard</Link><div className="akebo-eyebrow">AGRICULTURE INTELLIGENCE</div><h1>National intelligence</h1><p>Explore evidence-led agricultural insights and crop risk information.</p></div><div className="akebo-page-symbol"><ChartColumn size={22}/></div></header>
    <NationalAgricultureIntelligence/>
    <CropRiskForecast/>
    <footer className="akebo-page-foot">Insights depend on available evidence and source coverage. Forecasts are not guaranteed outcomes.</footer>
  </main>;
}
export default function IntelligencePage() { return <AuthShell showWorkspace={false}><IntelligencePageContent/></AuthShell>; }
