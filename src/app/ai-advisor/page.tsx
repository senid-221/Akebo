"use client";

import Link from "next/link";
import { ArrowLeft, BrainCircuit } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

function AIAdvisorPageContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Dashboard</Link><div className="akebo-eyebrow">AI AGRICULTURE ASSISTANT</div><h1>AKEBO AI Advisor</h1><p>Ask agriculture questions or submit a crop photo for symptom triage.</p></div><div className="akebo-page-symbol"><BrainCircuit size={22}/></div></header>
  </main>;
}
export default function AIAdvisorPage() { return <AuthShell showWorkspace={false} showAIWorkspace><AIAdvisorPageContent/></AuthShell>; }
