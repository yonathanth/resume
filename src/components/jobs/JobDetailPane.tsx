"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  MapPin,
  PenLine,
  Trash2,
  Wand2,
} from "lucide-react";
import { ApiError, canWriteCoverLetter } from "@/lib/api";
import type { JobDetail, TrackerStatus } from "@/lib/jobs-api";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { authHref } from "@/lib/quick-links";
import { useJob, useJobDocuments, useSaveJob, useUnsaveJob } from "@/hooks/use-jobs";
import { FitPanel } from "./FitPanel";
import { CoverLetterModal } from "./CoverLetterModal";
import { JobDocuments } from "./JobDocuments";
import { useTailorForJob } from "./TailorForJob";
import { EMPLOYMENT_LABEL, STATUS_LABEL, TRACKER_STATUSES, WORKPLACE_LABEL, postedAgo, postedDate, salaryText } from "./job-format";

export interface JobDetailContext {
  signedIn: boolean;
  isPro: boolean;
  /** They have a resume or target roles to match on. */
  hasProfile: boolean;
  /** This job's tracker stage, when saved. */
  savedStatus?: TrackerStatus;
  /** The resume matching reads: "Tailor my resume" starts from it (right on the job's page). */
  matchingCvId?: string | null;
  onSetup: () => void;
  /** Opens the paywall, saying what it's for. */
  onUpgrade: (reason?: string) => void;
}

function Fact({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[12px] text-neutral-500">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </p>
      <p className="mt-0.5 text-[14px] font-medium text-neutral-900">{value}</p>
    </div>
  );
}

const ACTION = "inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-center @2xl:px-3.5 text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";

export function JobDetailPane({ jobId, onBack, ctx }: { jobId: string; onBack?: () => void; ctx: JobDetailContext }) {
  const { data: job, isPending, isError, error } = useJob(jobId);

  if (isPending) {
    return (
      <div className="p-8">
        <div className="h-6 w-2/3 rounded bg-neutral-100 animate-pulse" />
        <div className="mt-3 h-4 w-1/3 rounded bg-neutral-100 animate-pulse" />
        <div className="mt-8 space-y-2.5">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-3.5 rounded bg-neutral-100 animate-pulse" style={{ width: `${95 - (i % 3) * 12}%` }} />
          ))}
        </div>
      </div>
    );
  }
  if (isError || !job) {
    return <div className="p-8 text-sm text-neutral-600">{error instanceof ApiError && error.status === 404 ? "This job isn't listed any more." : "Couldn't load this job. Please try again."}</div>;
  }
  return <JobDetailLoaded job={job} onBack={onBack} ctx={ctx} />;
}

function JobDetailLoaded({ job, onBack, ctx }: { job: JobDetail; onBack?: () => void; ctx: JobDetailContext }) {
  const router = useRouter();
  const saveJob = useSaveJob();
  const unsaveJob = useUnsaveJob();
  // The cover letter window: its latest letter, or straight to writing a new one.
  const [letterOpen, setLetterOpen] = useState<false | "view" | "write">(false);
  const [askApplied, setAskApplied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [justTailoredId, setJustTailoredId] = useState<string | null>(null);
  // Free has one cover letter to write; after it, letters are Pro.
  const { data: subscription } = useSubscriptionStatus();
  const freeLetterLeft = !ctx.isPro && Boolean(subscription?.freeCoverLetterLeft);
  const letterBadge = ctx.isPro ? null : freeLetterLeft ? "1 free" : "Pro";
  // What they've written for this job (tailored resumes, cover letters).
  const docs = useJobDocuments(job.id, ctx.signedIn);
  const tailoring = useTailorForJob({
    job,
    isPro: ctx.isPro,
    onSetup: ctx.onSetup,
    onUpgrade: (reason) => ctx.onUpgrade(reason),
    onTailored: setJustTailoredId,
  });

  const salary = salaryText(job);
  const saved = ctx.savedStatus;
  const onSaveError = (err: unknown) => {
    if (err instanceof ApiError && err.code === "PRO_REQUIRED") ctx.onUpgrade(err.message);
    else setActionError(err instanceof ApiError ? err.message : "Couldn't save that. Please try again.");
  };
  const setStatus = (status: TrackerStatus) => {
    setActionError(null);
    saveJob.mutate({ jobId: job.id, status }, { onError: onSaveError });
  };
  // Signed out, every action asks them to sign up (or log in) first, then picks
  // up where they were: this job, or tailoring to it (lib/quick-links).
  const jobSignup = authHref({ kind: "job", jobId: job.id });
  // Tailoring happens right here (TailorForJob). Signed out: sign up, then back to this job.
  const tailor = () => {
    if (!ctx.signedIn) return router.push(jobSignup);
    tailoring.start();
  };
  const coverLetter = (mode: "view" | "write" = "view") => {
    // Signed out: sign up, then back to this job (cover letters are Pro, so they see the job first).
    if (!ctx.signedIn) return router.push(jobSignup);
    // Free with its letter used: opening the one they wrote is fine; writing another is Pro.
    const hasLetter = (docs.data?.coverLetters.length ?? 0) > 0;
    if (!canWriteCoverLetter(subscription) && !(mode === "view" && hasLetter)) {
      return ctx.onUpgrade("You've used your free cover letter. With Pro, Moxie writes one for every job, from your resume, in your own voice.");
    }
    setLetterOpen(mode);
  };
  const resumes = docs.data?.resumes ?? [];
  const letters = docs.data?.coverLetters ?? [];
  const hasDocs = resumes.length > 0 || letters.length > 0;
  const share = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/jobs/${job.id}`);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 1800);
  };

  return (
    <div className="@container">
      {onBack && (
        <button type="button" onClick={onBack} className="flex items-center gap-1 px-5 pt-4 text-[13px] font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer md:hidden">
          <ArrowLeft className="h-4 w-4" /> All jobs
        </button>
      )}

      {/* Header and actions */}
      <div className="border-b border-neutral-100 px-5 pb-4 pt-5 sm:px-7">
        {job.closedAt && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-800">This job is no longer listed by the employer.</p>
        )}
        {/* Title and facts, with "copy link" tucked in the corner (in the actions row it wrapped onto a line of its own). */}
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[21px] font-bold leading-snug tracking-tight text-neutral-950">{job.title}</h1>
            <p className="mt-1 text-[14px] text-neutral-600">
              <span className="font-semibold text-neutral-800">{job.companyName}</span>
              {job.locationText ? ` · ${job.locationText}` : ""}
            </p>
            <p className="mt-0.5 text-[13px] text-neutral-500">
              Posted {postedAgo(job)}
              {job.workplaceType !== "unknown" && !(job.locationText ?? "").toLowerCase().includes(WORKPLACE_LABEL[job.workplaceType].toLowerCase())
                ? ` · ${WORKPLACE_LABEL[job.workplaceType]}`
                : ""}
              {salary ? ` · ${salary}` : ""}
            </p>
          </div>
          <button type="button" onClick={share} title="Copy link to this job" aria-label="Copy link to this job" className="-mr-1.5 shrink-0 rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 cursor-pointer">
            {linkCopied ? <Check className="h-4 w-4 text-emerald-600" /> : <Link2 className="h-4 w-4" />}
          </button>
        </div>

        {/* Narrow panes: a tidy 2x2 grid (Apply | Save, Tailor | Cover letter); wide: one row. */}
        <div className="mt-4 grid grid-cols-2 gap-2 @2xl:flex @2xl:flex-wrap @2xl:items-center">
          {ctx.signedIn ? (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={() => {
                if (saved !== "applied" && saved !== "interviewing" && saved !== "offer") setAskApplied(true);
              }}
              className={`${ACTION} border-neutral-950 bg-neutral-950 text-white hover:bg-neutral-800`}
            >
              <ExternalLink className="h-4 w-4" /> Apply
            </a>
          ) : (
            <Link href={jobSignup} className={`${ACTION} border-neutral-950 bg-neutral-950 text-white hover:bg-neutral-800`}>
              <ExternalLink className="h-4 w-4" /> Apply
            </Link>
          )}

          {!ctx.signedIn ? (
            <Link href={authHref({ kind: "job", jobId: job.id, save: true })} className={`${ACTION} border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300`}>
              <Bookmark className="h-4 w-4" /> Save
            </Link>
          ) : saved ? (
            <div className="flex min-w-0 items-center rounded-lg border border-neutral-200 bg-white">
              <BookmarkCheck className="ml-3 h-4 w-4 text-accent-strong" />
              <select
                aria-label="Application stage"
                value={saved}
                onChange={(e) => setStatus(e.target.value as TrackerStatus)}
                disabled={saveJob.isPending}
                className="min-w-0 flex-1 cursor-pointer bg-transparent py-2.5 pl-2 pr-2 text-sm font-semibold text-neutral-800 focus:outline-none"
              >
                {TRACKER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                title="Remove from saved"
                onClick={() => unsaveJob.mutate(job.id)}
                disabled={unsaveJob.isPending}
                className="border-l border-neutral-200 px-2.5 py-2.5 text-neutral-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setStatus("saved")} disabled={saveJob.isPending} className={`${ACTION} border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300`}>
              {saveJob.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bookmark className="h-4 w-4" />} Save
            </button>
          )}

          <button type="button" onClick={tailor} disabled={tailoring.running} className={`${ACTION} border-accent-border bg-accent-soft text-accent-strong hover:border-accent-light`}>
            <Wand2 className="h-4 w-4" /> {resumes.length ? "Tailor again" : "Tailor my resume"}
          </button>
          <button type="button" onClick={() => coverLetter("view")} className={`${ACTION} border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300`}>
            {letters.length ? <Check className="h-4 w-4 text-emerald-600" /> : <PenLine className="h-4 w-4" />} Cover letter
            {letterBadge && !letters.length && (
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${freeLetterLeft ? "bg-emerald-600 text-white" : "bg-neutral-950 text-white"}`}>{letterBadge}</span>
            )}
          </button>
        </div>

        {askApplied && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-[13px] text-neutral-700">
            Did you apply? Track it so you can follow up.
            <button
              type="button"
              onClick={() => {
                setStatus("applied");
                setAskApplied(false);
              }}
              className="ml-auto rounded-md bg-neutral-950 px-2.5 py-1 text-[12.5px] font-semibold text-white hover:bg-neutral-800 cursor-pointer"
            >
              Yes, mark applied
            </button>
            <button type="button" onClick={() => setAskApplied(false)} className="rounded-md px-2 py-1 text-[12.5px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer">
              Not yet
            </button>
          </div>
        )}
        {actionError && <p className="mt-2 text-[13px] font-medium text-red-600">{actionError}</p>}
        {tailoring.error && <p className="mt-2 text-[13px] font-medium text-red-600">{tailoring.error}</p>}
        {ctx.signedIn && hasDocs && (
          <div className="mt-4">
            <JobDocuments
              resumes={resumes}
              letters={letters}
              letterBadge={letterBadge}
              justTailoredId={justTailoredId}
              tailoring={tailoring.running}
              onTailor={tailor}
              onOpenLetter={() => coverLetter("view")}
              onWriteLetter={() => coverLetter(letters.length ? "write" : "view")}
            />
          </div>
        )}
      </div>

      {/* The posting, with the facts and the fit beside it on wide panes */}
      <div className="grid grid-cols-1 gap-5 px-5 pb-6 pt-5 sm:px-7 @3xl:grid-cols-[minmax(0,1fr)_300px] @3xl:gap-6">
        <div className="min-w-0 @3xl:order-1 order-2">
          <h2 className="text-[16px] font-bold text-neutral-950">About the job</h2>
          <div className="job-description mt-3" dangerouslySetInnerHTML={{ __html: job.descriptionHtml }} />
          {ctx.signedIn ? (
            <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-semibold text-neutral-600 hover:text-neutral-900">
              View the original posting <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <Link href={jobSignup} className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-semibold text-neutral-600 hover:text-neutral-900">
              View the original posting <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <aside className="order-1 space-y-4 @3xl:order-2">
          <FitPanel
            jobId={job.id}
            signedIn={ctx.signedIn}
            hasProfile={ctx.hasProfile}
            onSetup={ctx.onSetup}
            onUpgrade={() => ctx.onUpgrade("Pro shows how you fit every job: the gaps to address and the keywords your resume is missing.")}
          />
          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <h2 className="text-[15px] font-bold text-neutral-950">What this job offers</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 @3xl:grid-cols-1">
              {job.employmentType && <Fact icon={Briefcase} label="Job type" value={EMPLOYMENT_LABEL[job.employmentType]} />}
              {job.workplaceType !== "unknown" && <Fact icon={Building2} label="Workplace" value={WORKPLACE_LABEL[job.workplaceType]} />}
              {job.locationText && <Fact icon={MapPin} label="Location" value={job.locationText} />}
              {salary && <Fact icon={Banknote} label="Pay" value={salary} />}
              {job.department && <Fact icon={FileText} label="Team" value={job.department} />}
              <Fact icon={CalendarClock} label="Posted" value={postedDate(job).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} />
            </div>
          </section>
        </aside>
      </div>

      {tailoring.node}
      {letterOpen && (
        <CoverLetterModal
          jobId={job.id}
          jobTitle={job.title}
          companyName={job.companyName}
          startWriting={letterOpen === "write"}
          onClose={() => setLetterOpen(false)}
          onUpgrade={() => {
            setLetterOpen(false);
            ctx.onUpgrade("Cover letters come with Pro.");
          }}
        />
      )}
    </div>
  );
}
