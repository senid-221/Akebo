"use client";

import Link from "next/link";
import { ArrowLeft, Leaf } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { DiseaseEarlyWarning } from "@/components/disease-early-warning";

function CropHealthContent() {
  return <main className="akebo-page">
    <header className="akebo-page-head"><div><Link href="/" className="akebo-back"><ArrowLeft size={15}/> Overview</Link><div className="akebo-eyebrow">CROP HEALTH & FIELD OBSERVATIONS</div><h1>Crop health intelligence</h1><p>Record visible symptoms, follow field observations and track their review status.</p></div><div className="akebo-page-symbol"><Leaf size={22}/></div></header>
    <section className="akebo-metrics"><article><span>Monitoring scope</span><strong>My farms</strong><small>Private farm observations</small></article><article><span>Evidence status</span><strong>Recorded</strong><small>Farmer-submitted, not confirmed diagnosis</small></article><article><span>Follow-up</span><strong>Trackable</strong><small>New · Monitoring · Resolved</small></article></section>
    <DiseaseEarlyWarning/>
    <footer className="akebo-page-foot">AKEBO crop-health reports are observations, not verified diagnoses or public outbreak declarations. Seek qualified agronomist confirmation.</footer>
  </main>;
}
export default function CropHealthPage(){return <AuthShell showWorkspace={false}><CropHealthContent/></AuthShell>;}
