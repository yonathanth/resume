"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Check, FileCheck2, Flame, MapPin, PenLine } from "lucide-react";
import { CtaButton } from "@/components/CtaButton";
import { useJobSearch } from "@/hooks/use-jobs";

/** "30,000+": the open jobs right now, rounded down to a friendly number. */
function useOpenJobCount(): string | null {
  const { data } = useJobSearch({ pageSize: 1 });
  if (!data?.total) return null;
  const step = data.total >= 10000 ? 1000 : data.total >= 1000 ? 100 : 10;
  return `${(Math.floor(data.total / step) * step).toLocaleString("en")}+`;
}

// What matches look like in the app. Made-up employers: an illustration, not listings.
const SAMPLE_MATCHES = [
  { title: "Registered Nurse, Outpatient", company: "Northbridge Health", place: "Denver, CO", score: 91, tile: "bg-emerald-600", isNew: true },
  { title: "Store Manager", company: "Harbor & Field", place: "London, UK", score: 84, tile: "bg-sky-600", isNew: false },
  { title: "Backend Engineer", company: "Lumen Logistics", place: "Berlin · Remote", score: 78, tile: "bg-violet-600", isNew: true },
];

function scoreClasses(score: number) {
  return score >= 75 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700";
}

/** The right side of the hero: ranked matches, why the top one fits, and what's ready to send. */
function HeroMatchesPreview() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[440px] pb-10 pt-2 lg:pb-14">
      <div className="hero-rise [animation-delay:260ms] overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_30px_70px_-35px_rgba(15,17,21,0.45)]">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3.5">
          <span className="text-[14px] font-bold text-neutral-950">Your matches</span>
          <span className="text-[11.5px] text-neutral-400">Updated just now</span>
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

      {/* Why the top one fits */}
      <div className="hero-rise [animation-delay:420ms] absolute -left-4 bottom-0 w-[250px] rotate-[-2deg] rounded-xl border border-neutral-200 bg-white p-3.5 shadow-xl sm:-left-10">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Why you fit</p>
        <ul className="mt-2 space-y-1.5">
          {["5 years in outpatient care", "Active RN license", "EHR (Epic) experience"].map((s) => (
            <li key={s} className="flex items-center gap-1.5 text-[12px] text-neutral-700">
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> {s}
            </li>
          ))}
        </ul>
      </div>

      {/* What's ready to send */}
      <div className="hero-rise [animation-delay:540ms] absolute -right-3 bottom-8 flex rotate-[3deg] flex-col gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 shadow-xl sm:-right-8">
        <span className="flex items-center gap-2 text-[12px] font-semibold text-neutral-900">
          <FileCheck2 className="h-4 w-4 text-accent" /> CV tailored to this job
        </span>
        <span className="flex items-center gap-2 text-[12px] font-semibold text-neutral-900">
          <PenLine className="h-4 w-4 text-accent" /> Cover letter written
        </span>
      </div>
    </div>
  );
}

/**
 * The landing page's first screen: the promise (jobs that fit you, and a CV
 * and cover letter for each) with a live count of open jobs, and beside it
 * what matches look like. On phones it stacks.
 */
export function Hero() {
  const jobCount = useOpenJobCount();
  return (
    <section className="relative mx-auto grid min-h-svh w-full max-w-page grid-cols-1 content-center items-center gap-12 px-4 pb-12 pt-32 sm:gap-14 sm:px-6 sm:pt-36 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14 lg:px-8 lg:pb-12">
      {/* The promise. A container, so the headline sizes to the column. */}
      <div className="@container flex flex-col items-start text-left">
        <p className="hero-rise [animation-delay:60ms] mb-5 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[13px] font-medium text-neutral-600 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {jobCount ? `${jobCount} open jobs in the US, UK, Canada and Europe` : "Open jobs in the US, UK, Canada and Europe"}
        </p>
        {/* Always two lines: each line never wraps, and the size follows the column's width (capped). */}
        <h1 className="hero-rise [animation-delay:120ms] w-full text-[length:min(9.6cqi,84px)] font-semibold leading-[1.05] tracking-[-0.035em] text-neutral-950">
          <span className="block whitespace-nowrap">Find jobs that</span>
          <span className="block whitespace-nowrap">
            {/* The accent word: slanted, in the brand orange, with a hand-drawn underline that draws in. */}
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
        </h1>

        <p className="hero-rise [animation-delay:220ms] mt-5 max-w-md text-[15px] leading-snug text-neutral-500 sm:text-[17px] sm:leading-[1.45]">
          Add your CV and we rank thousands of jobs by how well you fit, and tell you why. Then apply with a CV and cover letter written for each one.
        </p>

        <div id="hero-cta" className="hero-rise [animation-delay:280ms] mt-8 flex flex-wrap items-center gap-3">
          <CtaButton href="/signup" size="hero" shine="subtle">
            Find my matches
          </CtaButton>
          <Link href="/jobs" className="group inline-flex items-center gap-1.5 px-2 py-3 text-[15px] font-semibold text-neutral-700 hover:text-neutral-950">
            Browse jobs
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
