"use client";

import React from "react";
import { AlertTriangle, Bell, Check, FileText, Send, Upload, Wand2 } from "lucide-react";
import { Reveal } from "@/components/Reveal";

// Three small pictures of the app, not screenshots: what each step looks like.

function AddCvVisual() {
  return (
    <div className="w-[230px] space-y-2.5">
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-accent-border bg-white px-3.5 py-3 shadow-sm">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
          <Upload className="h-4 w-4" />
        </span>
        <span className="text-[12.5px] font-semibold text-neutral-800">my-cv.pdf</span>
        <Check className="ml-auto h-4 w-4 text-emerald-600" />
      </div>
      <div className="rounded-xl border border-neutral-200 bg-white px-3.5 py-3 shadow-sm">
        <p className="text-[10.5px] font-semibold uppercase tracking-wide text-neutral-400">Looking for</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {["Store Manager", "Remote or hybrid", "London"].map((t) => (
            <span key={t} className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-medium text-neutral-700">
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function MatchesVisual() {
  const rows = [
    { t: "Area Manager", s: 88 },
    { t: "Retail Operations Lead", s: 81 },
    { t: "Assistant Store Manager", s: 74 },
  ];
  return (
    <div className="w-[240px] overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      {rows.map((r, i) => (
        <div key={r.t} className={`flex items-center justify-between gap-2 border-b border-neutral-100 px-3.5 py-2.5 last:border-b-0 ${i === 0 ? "bg-accent-soft/50" : ""}`}>
          <span className="truncate text-[12.5px] font-semibold text-neutral-900">{r.t}</span>
          <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10.5px] font-bold ${r.s >= 75 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
            {r.s}%
          </span>
        </div>
      ))}
      <div className="flex items-start gap-1.5 bg-neutral-50 px-3.5 py-2.5 text-[11px] text-neutral-600">
        <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" /> Missing: P&amp;L ownership. Add it if you have it.
      </div>
    </div>
  );
}

function ApplyVisual() {
  return (
    <div className="w-[230px] space-y-2">
      {[
        { icon: Wand2, label: "CV tailored to the job" },
        { icon: FileText, label: "Cover letter in your voice" },
        { icon: Send, label: "Applied · tracked" },
        { icon: Bell, label: "New matches every week" },
      ].map(({ icon: Icon, label }, i) => (
        <div key={label} className="flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 shadow-sm" style={{ marginLeft: i * 6 }}>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[12px] font-semibold text-neutral-800">{label}</span>
        </div>
      ))}
    </div>
  );
}

const STEPS = [
  {
    title: "Add your CV",
    body: "Upload the CV you have, or build one here in a few minutes. Tell us the roles, places and pay you want.",
    Visual: AddCvVisual,
  },
  {
    title: "See jobs that fit",
    body: "We read every open job against your CV and rank them. Each match says why you fit, and what's missing.",
    Visual: MatchesVisual,
  },
  {
    title: "Apply with confidence",
    body: "One click tailors your CV to the job and writes the cover letter. Track every application in one place.",
    Visual: ApplyVisual,
  },
];

/** How job matching works, right under the hero. */
export function JobsHowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto w-full max-w-page px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-5xl">
          How it <span className="text-accent">works</span>
        </h2>
        <p className="mt-4 text-base text-neutral-500 sm:text-lg">From your CV to the right jobs, and applications that stand out.</p>
      </Reveal>
      <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
        {STEPS.map(({ title, body, Visual }, i) => (
          <Reveal key={title} delay={i * 100}>
            <div className="h-full rounded-3xl border border-neutral-200 bg-white p-2.5 shadow-[0_12px_32px_-20px_rgba(15,17,21,0.22)]">
              <div className="relative flex h-[240px] items-center justify-center overflow-hidden rounded-[18px] border border-neutral-100 bg-neutral-50">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(0,0,0,0.05)_1px,transparent_1px)] [background-size:16px_16px]" />
                <div className="relative">
                  <Visual />
                </div>
              </div>
              <div className="px-3.5 pb-4 pt-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-strong">{i + 1}</span>
                  <h3 className="text-[18px] font-semibold tracking-tight text-neutral-950">{title}</h3>
                </div>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-neutral-500">{body}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
