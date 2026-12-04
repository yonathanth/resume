"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Crown, FileText, Loader2, Lock, Target } from "lucide-react";
import { ApiError } from "@/lib/api";
import type { JobFit } from "@/lib/jobs-api";
import { useJobFit } from "@/hooks/use-jobs";
import { authHref } from "@/lib/quick-links";
import { scoreLabel, scoreTone } from "./job-format";

/** The score as a ring, like a gauge. */
export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const tone = scoreTone(score);
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} className="stroke-neutral-100" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          className={tone.ring}
        />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-[17px] font-bold tabular-nums ${tone.text}`}>{score}</span>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-neutral-500">
        <Icon className="h-3.5 w-3.5" />
        {title}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

/** A locked list: blurred stand-in lines and what upgrading shows. */
function LockedRows({ count, what, onUpgrade }: { count: number; what: string; onUpgrade: () => void }) {
  if (count === 0) return <p className="text-[13px] text-neutral-500">None. Nice.</p>;
  return (
    <button type="button" onClick={onUpgrade} className="group relative block w-full text-left cursor-pointer">
      <div aria-hidden className="space-y-1.5 blur-[4px] select-none">
        {Array.from({ length: Math.min(count, 3) }, (_, i) => (
          <div key={i} className="h-3.5 rounded bg-neutral-200" style={{ width: `${88 - i * 14}%` }} />
        ))}
      </div>
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm group-hover:bg-neutral-800">
          <Lock className="h-3 w-3" /> Unlock {count} {what}
        </span>
      </span>
    </button>
  );
}

function Chips({ items, tone }: { items: string[]; tone: "match" | "missing" }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((k) => (
        <span
          key={k}
          className={`rounded-md border px-2 py-1 text-[12.5px] font-medium ${
            tone === "match" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {k}
        </span>
      ))}
    </div>
  );
}

function FitBody({ fit, onUpgrade }: { fit: JobFit; onUpgrade: () => void }) {
  return (
    <>
      <div className="flex items-center gap-4">
        <ScoreRing score={fit.score} />
        <div className="min-w-0">
          <p className={`text-[15px] font-bold ${scoreTone(fit.score).text}`}>{scoreLabel(fit.score)}</p>
          <p className="mt-0.5 text-[12.5px] text-neutral-500">Based on your resume and preferences</p>
        </div>
      </div>
      <p className="mt-4 text-[13.5px] leading-relaxed text-neutral-700">{fit.summary}</p>

      {fit.strengths.length > 0 && (
        <Section title="Why you fit" icon={CheckCircle2}>
          <ul className="space-y-1.5">
            {fit.strengths.map((s) => (
              <li key={s} className="flex gap-2 text-[13px] leading-snug text-neutral-700">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                {s}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Gaps to address" icon={AlertTriangle}>
        {fit.locked ? (
          <LockedRows count={fit.gapsCount} what={fit.gapsCount === 1 ? "gap" : "gaps"} onUpgrade={onUpgrade} />
        ) : fit.gaps.length ? (
          <ul className="space-y-1.5">
            {fit.gaps.map((g) => (
              <li key={g} className="flex gap-2 text-[13px] leading-snug text-neutral-700">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                {g}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-neutral-500">None found. Nice.</p>
        )}
      </Section>

      <Section title="Keywords" icon={Target}>
        {fit.matchedKeywords.length > 0 && (
          <>
            <p className="mb-1.5 text-[12px] text-neutral-500">
              On your resume{fit.locked && fit.matchedKeywordsCount > fit.matchedKeywords.length ? ` (${fit.matchedKeywordsCount})` : ""}
            </p>
            <Chips items={fit.matchedKeywords} tone="match" />
          </>
        )}
        <p className="mb-1.5 mt-3 text-[12px] text-neutral-500">Missing from your resume</p>
        {fit.locked ? (
          <LockedRows count={fit.missingKeywordsCount} what={fit.missingKeywordsCount === 1 ? "keyword" : "keywords"} onUpgrade={onUpgrade} />
        ) : fit.missingKeywords.length ? (
          <Chips items={fit.missingKeywords} tone="missing" />
        ) : (
          <p className="text-[13px] text-neutral-500">None. Your resume covers it.</p>
        )}
      </Section>
    </>
  );
}

/**
 * "Your match" on a job: how well the user fits it. Signed out, without a resume,
 * or past Free's top matches, it says what to do instead.
 */
export function FitPanel({
  jobId,
  signedIn,
  hasProfile,
  onSetup,
  onUpgrade,
}: {
  jobId: string;
  signedIn: boolean;
  /** They have a resume or target roles to match on. */
  hasProfile: boolean;
  onSetup: () => void;
  onUpgrade: () => void;
}) {
  const fit = useJobFit(jobId, signedIn && hasProfile);
  const shell = (children: React.ReactNode) => (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h2 className="text-[15px] font-bold text-neutral-950">Your match</h2>
      <div className="mt-3">{children}</div>
    </section>
  );

  if (!signedIn) {
    return shell(
      <div>
        <p className="text-[13.5px] leading-relaxed text-neutral-600">See how well you fit this job, which skills it wants that your resume is missing, and get a resume tailored to it.</p>
        <Link href={authHref({ kind: "job", jobId })} className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800">
          Sign up free to see your match
        </Link>
      </div>,
    );
  }
  if (!hasProfile || (fit.error instanceof ApiError && fit.error.code === "NEEDS_PROFILE")) {
    return shell(
      <div>
        <p className="text-[13.5px] leading-relaxed text-neutral-600">Add your resume and the roles you want, and we&apos;ll show how well you fit every job.</p>
        <button type="button" onClick={onSetup} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer">
          <FileText className="h-4 w-4" /> Set up matching
        </button>
      </div>,
    );
  }
  if (fit.error instanceof ApiError && fit.error.code === "PRO_REQUIRED") {
    return (
      <section className="rounded-2xl border border-accent-border bg-[linear-gradient(135deg,#fff2eb_0%,#ffffff_70%)] p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-neutral-950">See how you fit this job</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">Free shows the fit for your top matches. Pro shows it for every job, with the gaps and missing keywords to fix.</p>
          </div>
        </div>
        <button type="button" onClick={onUpgrade} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer">
          <Crown className="h-4 w-4" /> Upgrade to Pro
        </button>
      </section>
    );
  }
  if (fit.isPending) {
    return shell(
      <div className="flex items-center gap-3 py-2 text-[13px] text-neutral-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Reading the job against your resume...
      </div>,
    );
  }
  if (fit.isError || !fit.data) {
    return shell(
      <div>
        <p className="text-[13px] text-neutral-600">{fit.error instanceof ApiError ? fit.error.message : "Couldn't work out your match just now."}</p>
        <button type="button" onClick={() => fit.refetch()} className="mt-3 text-[13px] font-semibold text-neutral-900 underline underline-offset-2 cursor-pointer">
          Try again
        </button>
      </div>,
    );
  }
  return shell(<FitBody fit={fit.data} onUpgrade={onUpgrade} />);
}
