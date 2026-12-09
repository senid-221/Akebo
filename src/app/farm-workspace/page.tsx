"use client";

import Link from "next/link";
import { ArrowLeft, Tractor } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

function FarmWorkspacePageContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Dashboard</Link><div className="akebo-eyebrow">FARM OPERATIONS</div><h1>Farm workspace</h1><p>Manage fields, crop cycles, tasks, expenses and harvest records in one place.</p></div><div className="akebo-page-symbol"><Tractor size={22}/></div></header>
  </main>;
}
export default function FarmWorkspacePage() { return <AuthShell showWorkspace={false} showFarmWorkspace><FarmWorkspacePageContent/></AuthShell>; }
