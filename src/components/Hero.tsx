"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Check, FileCheck2, Flame, MapPin, PenLine } from "lucide-react";
import { CtaButton } from "@/components/CtaButton";
import { authHref } from "@/lib/quick-links";

/** "Find my matches": sign up, then straight to the matches. */
const MATCHES_SIGNUP = authHref({ kind: "open", path: "/dashboard/jobs" });

// What matches look like in the app. Made-up employers: an illustration, not listings.
const SAMPLE_MATCHES = [
  { title: "Registered Nurse, Outpatient", company: "Northbridge Health", place: "Denver, CO", score: 91, tile: "bg-emerald-600", isNew: true },
  { title: "Store Manager", company: "Harbor & Field", place: "London, UK", score: 84, tile: "bg-sky-600", isNew: false },
  { title: "Backend Engineer", company: "Lumen Logistics", place: "Berlin · Remote", score: 78, tile: "bg-violet-600", isNew: true },
];

function scoreClasses(score: number) {
  return score >= 75 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700";
}

// What's ready for the top match: the payoff of picking a job.
const READY = [
  { icon: FileCheck2, label: "Resume", state: "Tailored" },
  { icon: PenLine, label: "Cover letter", state: "Written" },
];

/** The right side of the hero: ranked matches, and pinned to their top-right corner, what's ready to send for the top one. */
function HeroMatchesPreview() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[440px] pt-24">
      <div className="hero-rise [animation-delay:260ms] overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_30px_70px_-35px_rgba(15,17,21,0.45)]">
        <div className="border-b border-neutral-100 px-5 py-3.5">
          <span className="text-[14px] font-bold text-neutral-950">Your matches</span>
        </div>
        {SAMPLE_MATCHES.map((m, i) => (
          <div key={m.title} className={`relative border-b border-neutral-100 px-5 py-3.5 last:border-b-0 ${i === 0 ? "bg-accent-soft/50" : ""}`}>
            {i === 0 && <span className="absolute inset-y-0 left-0 w-1 bg-accent" />}
            <div className="flex items-center gap-2">
              {m.isNew && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-strong">
                  <Flame className="h-3 w-3" /> New
                </span>
              )}
              <span className={`ml-auto rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${scoreClasses(m.score)}`}>{m.score}% match</span>
            </div>
            <p className="mt-1 text-[14px] font-bold leading-snug text-neutral-950">{m.title}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className={`flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold text-white ${m.tile}`}>{m.company.charAt(0)}</span>
              <span className="truncate text-[12px] text-neutral-500">
                <span className="font-medium text-neutral-700">{m.company}</span> · <MapPin className="inline h-3 w-3 -translate-y-px" /> {m.place}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Ready to send, for the top match: pinned over the card's top-right corner. */}
      <div className="hero-rise [animation-delay:480ms] absolute -right-3 top-0 w-[200px] rotate-[2.5deg] rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-[0_24px_50px_-20px_rgba(15,17,21,0.35)] backdrop-blur sm:-right-10">
        <p className="px-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-neutral-400">Ready to send</p>
        <ul className="mt-2 space-y-1.5">
          {READY.map(({ icon: Icon, label, state }) => (
            <li key={label} className="flex items-center gap-2.5 rounded-xl bg-neutral-50 px-2 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold leading-tight text-neutral-950">{label}</span>
                <span className="block text-[11px] leading-tight text-neutral-500">{state}</span>
              </span>
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * The landing page's first screen: the promise (jobs that fit you, and a resume
 * and cover letter for each), two ways in (find matches, or build a resume
 * with AI first), and beside it what matches look like. On
 * phones it stacks.
 */
export function Hero() {
  return (
    <section className="relative mx-auto grid min-h-svh w-full max-w-page grid-cols-1 content-center items-center gap-12 px-4 pb-12 pt-32 sm:gap-14 sm:px-6 sm:pt-36 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14 lg:px-8 lg:pb-12">
      {/* The promise. A container, so the headline sizes to the column. */}
      <div className="@container flex flex-col items-start text-left">
        {/* The two halves of the promise, a line each: the jobs, then a resume for each.
            Each line never wraps, and the size follows the column's width (capped). */}
        <h1 className="hero-rise [animation-delay:120ms] w-full text-[length:min(8.4cqi,66px)] font-semibold leading-[1.08] tracking-[-0.035em] text-neutral-950">
          <span className="block whitespace-nowrap">
            Jobs that{" "}
            {/* The accent words: slanted, in the brand orange, with a hand-drawn underline that draws in. */}
            <span className="relative inline-block pr-[0.06em] italic text-accent">
              fit you
              <svg
                className="pointer-events-none absolute -bottom-[0.08em] left-0 h-[0.2em] w-full overflow-visible text-accent-light"
                viewBox="0 0 200 14"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path className="hero-underline" pathLength={1} d="M3 10 C 45 4, 110 2, 197 7" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
            .
          </span>
          <span className="block whitespace-nowrap">a resume made for each.</span>
        </h1>

        <p className="hero-rise [animation-delay:220ms] mt-5 max-w-lg text-[15px] leading-snug text-neutral-500 sm:text-[17px] sm:leading-[1.45]">
          We rank thousands of open jobs by how well your resume fits, and show you why. Pick one, and Moxie tailors your resume and writes the cover letter for it.
        </p>

        {/* Two ways in: people looking for jobs, and people who first need a resume (built with AI, no account until it writes). */}
        <div id="hero-cta" className="hero-rise [animation-delay:280ms] mt-8 flex flex-wrap items-center gap-3">
          <CtaButton href={MATCHES_SIGNUP} size="hero" shine="subtle">
            Find my matches
          </CtaButton>
          <Link href="/try/create" className="group inline-flex items-center gap-1.5 px-2 py-3 text-[15px] font-semibold text-neutral-700 hover:text-neutral-950">
            Build my resume with AI
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      <div className="w-full">
        <HeroMatchesPreview />
      </div>
    </section>
  );
}
