"use client";

import React from "react";
import { AlertTriangle, ArrowRight, Check, FileText, MapPin, Send, UploadCloud, Wand2 } from "lucide-react";
import { AnimatedSteps, Cursor, Done, Stage, Work, type AnimatedStep, type VisualProps } from "@/components/HowItWorks";

// How job matching works, as three little animated stories in the same style
// as the resume steps further down (HowItWorks): the click, Moxie doing the
// work, then the result, on a 5s loop. Timings are in globals.css
// ("How it works: job matching"). Card 1 and 3's opening scene, cursor and
// button share card 2 of the resume steps' timing (hiw2-*), so the click
// lands on a button in the same spot (y 148 to 178).

/** The panel's primary button, where the shared hiw2 cursor clicks. */
function StageButton({ children }: { children: React.ReactNode }) {
  return (
    <span className="hiw2-btn absolute inset-x-3 top-[148px] flex h-[30px] items-center justify-center gap-1 rounded-lg bg-neutral-950 text-[10.5px] font-semibold text-white">
      {children}
    </span>
  );
}

// 1: the resume drops in, what you're after fills in, "Find my matches",
// Moxie reads it, and your jobs are ranked.
const WANTS = ["Store Manager", "Hybrid", "London"];

export function AddResumeVisual({ playing = true }: VisualProps) {
  return (
    <Stage>
      <div className="hiw2-scene-a absolute inset-0 p-3">
        <div className="h-[14px] text-[10.5px] font-bold text-neutral-900">Add your resume</div>
        <div className="mt-2 flex h-[44px] items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50">
          <span className="hiwj1-file flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-[10.5px] font-medium text-neutral-700 shadow-sm">
            <UploadCloud className="h-3.5 w-3.5 text-accent" /> my-resume.pdf
            <Check className="h-3 w-3 text-emerald-600" />
          </span>
        </div>
        <div className="mt-2.5 text-[9.5px] font-semibold uppercase tracking-wide text-neutral-400">Looking for</div>
        <div className="mt-1 flex flex-wrap gap-1">
          {WANTS.map((w, i) => (
            <span
              key={w}
              className="hiwj1-chip rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-strong"
              style={{ animationDelay: `${i * 0.2}s` }}
            >
              {w}
            </span>
          ))}
        </div>
        <StageButton>
          Find my matches <ArrowRight className="h-3 w-3" />
        </StageButton>
      </div>

      <Work caption="Ranking open jobs" animation="read" playing={playing} />
      <Done>Jobs ranked for you</Done>
      <Cursor className="hiw2-cursor" />
    </Stage>
  );
}

// 2: matches slide in, the top one is opened, and its fit fills in: the score,
// what you have, and what's missing.
const MATCH_ROWS = [
  { t: "Area Manager", c: "Harbor & Field", s: 88 },
  { t: "Retail Operations Lead", c: "Northgate", s: 81 },
  { t: "Assistant Store Manager", c: "Lumen", s: 74 },
];
const HAVE = ["Led teams of 20+", "Rota and stock planning"];

function badge(score: number) {
  return score >= 75 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700";
}

export function MatchesVisual() {
  return (
    <Stage>
      {/* A: the ranked list */}
      <div className="hiwj2-scene-a absolute inset-0 p-3">
        <div className="h-[14px] text-[10.5px] font-bold text-neutral-900">Your matches</div>
        <div className="mt-2 space-y-1">
          {MATCH_ROWS.map((r, i) => (
            <div
              key={r.t}
              className="hiwj2-row relative flex h-[42px] items-center gap-2 rounded-lg border border-neutral-200 px-2.5"
              style={{ animationDelay: `${i * 0.15}s` }}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-neutral-900 text-[10px] font-bold text-white">{r.c.charAt(0)}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[10.5px] font-semibold leading-tight text-neutral-900">{r.t}</div>
                <div className="text-[9.5px] text-neutral-400">{r.c}</div>
              </div>
              <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums ${badge(r.s)}`}>{r.s}%</span>
              {i === 0 && <div className="hiwj2-pick pointer-events-none absolute -inset-px rounded-lg border-2 border-accent bg-accent/5" />}
            </div>
          ))}
        </div>
      </div>

      {/* B: why you fit */}
      <div className="hiwj2-scene-b absolute inset-0 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-neutral-900">Area Manager</span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">88% match</span>
        </div>
        <div className="mt-2 h-[6px] overflow-hidden rounded-full bg-neutral-100">
          <div className="hiwj2-bar h-full w-[88%] origin-left rounded-full bg-emerald-500" />
        </div>
        <div className="mt-3 text-[9.5px] font-semibold uppercase tracking-wide text-neutral-400">Why you fit</div>
        <ul className="mt-1.5 space-y-1.5">
          {HAVE.map((h, i) => (
            <li key={h} className="hiwj2-item flex items-center gap-1.5 text-[10.5px] text-neutral-700" style={{ animationDelay: `${i * 0.3}s` }}>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </span>
              {h}
            </li>
          ))}
          <li className="hiwj2-item flex items-center gap-1.5 rounded-md bg-amber-50 px-1.5 py-1 text-[10.5px] text-amber-800" style={{ animationDelay: "0.6s" }}>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" /> Missing: P&amp;L ownership
          </li>
        </ul>
      </div>

      <Cursor className="hiwj2-cursor" />
    </Stage>
  );
}

// 3: the job, one click, Moxie writes, and it's all ready and tracked.
const READY = [
  { Icon: Wand2, label: "Resume tailored" },
  { Icon: FileText, label: "Cover letter written" },
  { Icon: Send, label: "Moved to Applied" },
];

export function ApplyVisual({ playing = true }: VisualProps) {
  return (
    <Stage>
      <div className="hiw2-scene-a absolute inset-0 p-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-[12px] font-bold text-white">H</span>
          <div className="min-w-0 flex-1">
            <div className="text-[11.5px] font-bold leading-tight text-neutral-950">Area Manager</div>
            <div className="mt-0.5 flex items-center gap-1 text-[9.5px] text-neutral-500">
              Harbor &amp; Field · <MapPin className="h-2.5 w-2.5" /> London
            </div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">88%</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1">
          {["Full-time", "Hybrid", "£48k to £55k"].map((t) => (
            <span key={t} className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[9.5px] font-medium text-neutral-600">
              {t}
            </span>
          ))}
        </div>
        <div className="mt-3 space-y-1">
          <div className="h-[5px] w-full rounded-full bg-neutral-100" />
          <div className="h-[5px] w-[85%] rounded-full bg-neutral-100" />
          <div className="h-[5px] w-[60%] rounded-full bg-neutral-100" />
        </div>
        <StageButton>
          <Wand2 className="h-3 w-3" /> Tailor resume + cover letter
        </StageButton>
      </div>

      <Work caption="Writing for this job" animation="write" playing={playing} />

      {/* Done: everything for the application, ticked off */}
      <div className="hiw-done absolute inset-0 flex flex-col justify-center gap-1.5 px-8">
        {READY.map(({ Icon, label }, i) => (
          <div
            key={label}
            className="hiwj3-row flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-2 shadow-sm"
            style={{ animationDelay: `${i * 0.15}s` }}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-accent-strong">
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="flex-1 text-[11px] font-semibold text-neutral-800">{label}</span>
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check className="h-2.5 w-2.5 stroke-[3]" />
            </span>
          </div>
        ))}
      </div>

      <Cursor className="hiw2-cursor" />
    </Stage>
  );
}

const STEPS: AnimatedStep[] = [
  {
    title: "Add your resume",
    body: "Upload the resume you have, or build one here in a few minutes. Tell us the roles, places and pay you want.",
    Visual: AddResumeVisual,
  },
  {
    title: "See jobs that fit",
    body: "We read every open job against your resume and rank them. Each match says why you fit, and what's missing.",
    Visual: MatchesVisual,
  },
  {
    title: "Apply with confidence",
    body: "One click tailors your resume to the job and writes the cover letter. Track every application in one place.",
    Visual: ApplyVisual,
  },
];

/** How job matching works, right under the hero. */
export function JobsHowItWorks() {
  return (
    <AnimatedSteps
      id="how-it-works"
      heading={
        <>
          How it <span className="text-accent">works</span>
        </>
      }
      subheading="From your resume to the right jobs, and applications that stand out."
      steps={STEPS}
    />
  );
}
