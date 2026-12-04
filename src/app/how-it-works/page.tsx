import React from "react";
import { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CtaButton } from "@/components/CtaButton";
import { Reveal } from "@/components/Reveal";
import { EditorVisual, JobVisual, SourceVisual } from "@/components/HowItWorks";
import { AddResumeVisual, ApplyVisual, MatchesVisual } from "@/components/landing/JobsHowItWorks";
import { authHref } from "@/lib/quick-links";

export const metadata: Metadata = pageMetadata({
  title: "How it works",
  description:
    "Add your resume, see the open jobs that fit you ranked and explained, then apply with a tailored resume and cover letter for each.",
  path: "/how-it-works",
});

// The full version of the home page's two How it works sections, job matching
// (JobsHowItWorks) then the resume itself (HowItWorks): the same steps and
// animations, each with room for a fuller explanation.

type Step = { title: string; lead: string; Visual: React.ComponentType };

// The first part has no header of its own: the page's title leads straight
// into it. The second gets one, where the page turns from jobs to resumes.
type Part = { id: string; header?: { eyebrow: string; heading: React.ReactNode; intro: string }; steps: Step[] };

const PARTS: Part[] = [
  {
    id: "jobs",
    steps: [
      {
        title: "Add your resume",
        lead: "Upload the resume you have, or build one here with AI in a few minutes. Then tell us the roles, places, remote or not, and pay you're after.",
        Visual: AddResumeVisual,
      },
      {
        title: "See jobs that fit",
        lead: "We read open jobs straight from employers' career pages and rank them against your resume. Each match shows what you already have and what's missing.",
        Visual: MatchesVisual,
      },
      {
        title: "Apply with confidence",
        lead: "One click tailors your resume to the job and writes a cover letter for it. Save jobs, track every application, and get new matches by email.",
        Visual: ApplyVisual,
      },
    ],
  },
  {
    id: "resume",
    header: {
      eyebrow: "Resume tools",
      heading: (
        <>
          Your resume in <span className="text-accent">three steps</span>
        </>
      ),
      intro: "When you need a new resume, or a better one, the AI does the heavy lifting.",
    },
    steps: [
      {
        title: "Share your details",
        lead: "Start from whatever you already have. The AI sorts it into a resume and only asks about what's missing.",
        Visual: SourceVisual,
      },
      {
        title: "Tailor it to the job",
        lead: "Paste the job post, or just the job title. Your resume is rewritten around what that role asks for, using only what's true about you.",
        Visual: JobVisual,
      },
      {
        title: "Download and apply",
        lead: "Your resume opens in the editor so you can check it over before it goes anywhere, then download a polished PDF.",
        Visual: EditorVisual,
      },
    ],
  },
];

function StepRow({ step, i }: { step: Step; i: number }) {
  const { title, lead, Visual } = step;
  return (
    <div className={`grid grid-cols-1 items-center gap-8 lg:gap-14 ${i % 2 === 1 ? "lg:grid-cols-[3fr_2fr]" : "lg:grid-cols-[2fr_3fr]"}`}>
      {/* Centred on phones and tablets; from lg it sits beside its visual, left-aligned. */}
      <Reveal className={`text-center lg:text-left ${i % 2 === 1 ? "lg:order-2 lg:pl-4" : "lg:pr-4"}`}>
        <div className="flex items-center justify-center gap-3 lg:justify-start">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-[15px] font-semibold text-accent-strong">{i + 1}</span>
          <span className="text-[13px] font-medium uppercase tracking-[0.12em] text-neutral-400">Step {i + 1}</span>
        </div>
        <h3 className="mt-5 text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">{title}</h3>
        <p className="mx-auto mt-4 max-w-md text-[17px] leading-relaxed text-neutral-500 sm:text-lg lg:mx-0">{lead}</p>
      </Reveal>

      <Reveal delay={120} className={i % 2 === 1 ? "lg:order-1" : ""}>
        <div className="rounded-3xl border border-neutral-200 bg-white p-2.5 shadow-[0_12px_32px_-20px_rgba(15,17,21,0.22)]">
          <div className="relative flex h-[280px] items-center justify-center overflow-hidden rounded-[18px] border border-neutral-100 bg-neutral-50 sm:h-[340px]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(0,0,0,0.05)_1px,transparent_1px)] [background-size:16px_16px]" />
            <div className="relative sm:scale-125">
              <Visual />
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-[#fdfdfd] font-sans text-neutral-900 selection:bg-accent selection:text-white">
      <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40" />

      <Navbar />

      <main className="relative z-10 mx-auto w-full max-w-page px-4 pb-24 pt-36 sm:px-6 sm:pt-40 lg:px-8">
        {/* Header */}
        <Reveal className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-neutral-950 sm:text-6xl sm:leading-[1.05]">
            How it <span className="text-accent">works.</span>
          </h1>
          <p className="mt-5 text-balance text-base text-neutral-500 sm:text-lg">
            Find the jobs that fit you, then apply with a resume and cover letter made for each.
          </p>
        </Reveal>

        {PARTS.map((part) => (
          <section key={part.id} id={part.id} className={`scroll-mt-28 ${part.header ? "mt-28 sm:mt-40" : "mt-16 sm:mt-20"}`}>
            {part.header && (
              <Reveal className="mx-auto mb-14 max-w-2xl text-center sm:mb-20">
                <span className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-strong">{part.header.eyebrow}</span>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-neutral-950 sm:text-5xl">{part.header.heading}</h2>
                <p className="mt-4 text-base text-neutral-500 sm:text-lg">{part.header.intro}</p>
              </Reveal>
            )}
            <div className="space-y-16 sm:space-y-24">
              {part.steps.map((step, i) => (
                <StepRow key={step.title} step={step} i={i} />
              ))}
            </div>
          </section>
        ))}

        {/* Closing CTA */}
        <Reveal className="mx-auto mt-28 max-w-2xl text-center sm:mt-36">
          <h2 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-5xl sm:leading-[1.08]">Ready when you are.</h2>
          <p className="mt-4 text-base text-neutral-500 sm:text-lg">Start free: your top matches, and a free AI resume of each kind. No card needed.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <CtaButton href={authHref({ kind: "open", path: "/dashboard/jobs" })}>Find my matches</CtaButton>
            <Link href="/try/create" className="px-4 py-2 text-[15px] font-medium text-neutral-600 transition-colors hover:text-neutral-950">
              Build my resume with AI
            </Link>
          </div>
        </Reveal>
      </main>

      <Footer />
    </div>
  );
}
