"use client";

import Link from "next/link";
import { ArrowLeft, Leaf } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { DiseaseEarlyWarning } from "@/components/disease-early-warning";

function CropHealthContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">CROP HEALTH</div><h1>Crop health</h1><p>Record symptoms and follow field observations.</p></div><div className="akebo-page-symbol"><Leaf size={22}/></div></header>
    <DiseaseEarlyWarning/>
    <p className="akebo-page-foot">Reports are observations, not confirmed diagnoses. Consult an agronomist when needed.</p>
  </main>;
}
export default function CropHealthPage(){return <AuthShell showWorkspace={false}><CropHealthContent/></AuthShell>;}
