"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { HeroBeforeAfter } from "@/components/RealResultsSection";

/**
 * The same resume, whole, before and after (the old hero's picture). Its
 * entrance plays once on mount, which is long before anyone scrolls down
 * here, so it's mounted again the moment it comes into view to play then.
 */
function TransformedResume() {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} aria-label="Example: the same resume before and after gomoxie" role="img">
      <HeroBeforeAfter key={seen ? "seen" : "waiting"} full />
    </div>
  );
}

/**
 * The resume tools, after the hero: the pitch on the left, open on the page
 * (no card around it), and on the right the same resume before and after.
 */
export function FeaturesSection() {
  return (
    <section id="features" className="mx-auto w-full max-w-page px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
      <Reveal className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-5xl sm:leading-[1.08]">
          Every application, <span className="text-accent">ready</span>.
          <br />
          <span className="text-neutral-400">Your resume, done for each job.</span>
        </h2>
      </Reveal>

      <div className="mt-12 grid grid-cols-1 items-center gap-10 sm:mt-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        {/* The pitch */}
        <Reveal delay={100}>
          <h3 className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-[32px] sm:leading-[1.15]">A resume for every job, in minutes.</h3>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-neutral-600 sm:text-base">
            No resume yet, an old one to fix, or a job to apply for: build it, improve it, tailor it to the posting and check its score before you send it.
          </p>

          <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Link
              href="/try/create"
              className="group inline-flex items-center justify-center gap-2 rounded-lg bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
            >
              Try for free
              <ArrowRight className="h-4 w-4 text-accent transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/templates"
              className="inline-flex items-center justify-center rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold text-neutral-800 transition-colors hover:border-neutral-400"
            >
              Browse templates
            </Link>
          </div>
        </Reveal>

        {/* One resume, transformed */}
        <TransformedResume />
      </div>
    </section>
  );
}
