"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, FileText, Mail, PenLine, RotateCcw, Wand2 } from "lucide-react";
import type { CoverLetter, JobResume } from "@/lib/jobs-api";
import { editorHref } from "@/lib/finished-cv";

// On a job's page: what's ready for applying to it. The resume tailored for
// it and its cover letter, each to open, plus tailoring again or rewriting.
// Shows what's missing too, so the next step is one click.

function when(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const ROW_BUTTON = "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

function Row({
  icon: Icon,
  done,
  title,
  detail,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  done: boolean;
  title: string;
  detail: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${done ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>
        <Icon className="h-4 w-4" />
        {done && <CheckCircle2 className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-white text-emerald-600" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-neutral-950">{title}</p>
        <p className="truncate text-[12.5px] text-neutral-500">{detail}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

export function JobDocuments({
  resumes,
  letters,
  letterBadge,
  justTailoredId,
  tailoring,
  onTailor,
  onOpenLetter,
  onWriteLetter,
}: {
  resumes: JobResume[];
  letters: CoverLetter[];
  /** "1 free" (Free's free letter), "Pro", or none (paid plans). */
  letterBadge: string | null;
  /** The resume tailored a moment ago, marked as new. */
  justTailoredId: string | null;
  tailoring: boolean;
  onTailor: () => void;
  onOpenLetter: () => void;
  /** A new letter (or version). */
  onWriteLetter: () => void;
}) {
  const resume = resumes[0] ?? null;
  const letter = letters[0] ?? null;
  return (
    <section aria-label="Ready for this job" className={`rounded-2xl border bg-white p-4 ${resume && letter ? "border-emerald-200" : "border-neutral-200"}`}>
      <p className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-neutral-400">{resume && letter ? "Ready to apply" : "Your application"}</p>
      <div className="divide-y divide-neutral-100">
        <Row
          icon={FileText}
          done={Boolean(resume)}
          title={resume ? "Resume tailored for this job" : "No tailored resume yet"}
          detail={
            resume ? (
              <>
                {resume.id === justTailoredId ? <span className="font-semibold text-emerald-700">Just tailored</span> : `Tailored ${when(resume.updatedAt)}`}
                {resume.score !== null ? ` · Score ${resume.score}` : ""}
                {resume.locked ? " · Unlock to download" : ""}
                {resumes.length > 1 ? ` · ${resumes.length} versions` : ""}
              </>
            ) : (
              "Moxie rewrites your resume for what this job asks for."
            )
          }
        >
          {resume && (
            <Link href={editorHref(resume.id)} className={`${ROW_BUTTON} bg-neutral-950 text-white hover:bg-neutral-800`}>
              Open
            </Link>
          )}
          <button type="button" onClick={onTailor} disabled={tailoring} className={`${ROW_BUTTON} ${resume ? "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950" : "bg-accent-soft text-accent-strong hover:bg-accent-soft/70"}`}>
            {resume ? <RotateCcw className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />}
            {resume ? "Tailor again" : "Tailor now"}
          </button>
        </Row>
        <Row
          icon={Mail}
          done={Boolean(letter)}
          title={letter ? "Cover letter written" : "No cover letter yet"}
          detail={letter ? `Written ${when(letter.updatedAt)}${letters.length > 1 ? ` · ${letters.length} versions` : ""}` : "Written from your resume, for this job."}
        >
          {letter && (
            <button type="button" onClick={onOpenLetter} className={`${ROW_BUTTON} bg-neutral-950 text-white hover:bg-neutral-800`}>
              View
            </button>
          )}
          <button type="button" onClick={onWriteLetter} className={`${ROW_BUTTON} ${letter ? "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950" : "border border-neutral-200 text-neutral-800 hover:border-neutral-300"}`}>
            {letter ? <RotateCcw className="h-3.5 w-3.5" /> : <PenLine className="h-3.5 w-3.5" />}
            {letter ? "Rewrite" : "Write one"}
            {letterBadge && (
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ${letterBadge === "Pro" ? "bg-neutral-950" : "bg-emerald-600"}`}>{letterBadge}</span>
            )}
          </button>
        </Row>
      </div>
    </section>
  );
}
