"use client";

import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { AgricultureAlertCenter } from "@/components/agriculture-alert-center";
import { AgricultureReviewAndNotifications } from "@/components/agriculture-review-notifications";

function AlertsPageContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Dashboard</Link><div className="akebo-eyebrow">ALERTS & REVIEW</div><h1>Agriculture alerts</h1><p>Review submitted observations, alerts and follow-up actions.</p></div><div className="akebo-page-symbol"><ShieldCheck size={22}/></div></header>
    <AgricultureAlertCenter/>
    <AgricultureReviewAndNotifications/>
    <footer className="akebo-page-foot">Alerts and reports require evidence and appropriate review before being treated as confirmed.</footer>
  </main>;
}
export default function AlertsPage() { return <AuthShell showWorkspace={false}><AlertsPageContent/></AuthShell>; }
