"use client";

import React, { useEffect, useState } from "react";
import { Bookmark, ChevronRight, ClipboardPaste, Loader2, PenLine, Search, X } from "lucide-react";
import type { JobSummary } from "@/lib/jobs-api";
import { canWriteCoverLetter } from "@/lib/api";
import { useJobSearch, useSavedJobs } from "@/hooks/use-jobs";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { ProUpgradeModal } from "@/components/dashboard/ProUpgradeModal";
import { CoverLetterModal, PastedCoverLetterModal } from "./CoverLetterModal";

// "Write a cover letter" as a tool of its own (the Builder, Home): pick the
// job it's for (one you saved, or any listed job), then the same writer as on
// a job's page (CoverLetterModal); or, for a job found elsewhere, paste its
// posting (PastedCoverLetterModal). Pro only, like the rest of cover letters.

const PRO_REASON = "You've used your free cover letter. With Pro, Moxie writes one for every job, from your resume, in your own voice.";

function JobRow({ job, onPick, saved }: { job: JobSummary; onPick: (job: JobSummary) => void; saved?: boolean }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(job)}
        className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-neutral-50 cursor-pointer"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-[13px] font-bold text-white">{job.companyName.charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold text-neutral-950">{job.title}</span>
          <span className="block truncate text-[12.5px] text-neutral-500">
            {job.companyName}
            {job.locationText ? ` · ${job.locationText}` : ""}
          </span>
        </span>
        {saved && <Bookmark className="h-3.5 w-3.5 shrink-0 text-accent-strong" />}
        <ChevronRight className="h-4 w-4 shrink-0 text-neutral-300 transition-all group-hover:translate-x-0.5 group-hover:text-neutral-600" />
      </button>
    </li>
  );
}

/** Any listed job matching what they typed (mounted only while there's a query). */
function SearchResults({ q, onPick }: { q: string; onPick: (job: JobSummary) => void }) {
  const { data, isPending, isError } = useJobSearch({ q, page: 1, pageSize: 8 });
  if (isPending) {
    return (
      <p className="flex items-center gap-2 px-3 py-6 text-sm text-neutral-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Searching jobs...
      </p>
    );
  }
  if (isError) return <p className="px-3 py-6 text-sm text-neutral-600">Couldn&apos;t search just now. Please try again.</p>;
  if (data.items.length === 0) return <p className="px-3 py-6 text-sm text-neutral-500">No listed jobs match that. Try the job title or the company&apos;s name.</p>;
  return (
    <ul className="space-y-0.5">
      {data.items.map((job) => (
        <JobRow key={job.id} job={job} onPick={onPick} />
      ))}
    </ul>
  );
}

/** Pick a job: your saved ones first, or search every listed job. */
function JobPicker({ onPick, onPaste, onClose }: { onPick: (job: JobSummary) => void; onPaste: () => void; onClose: () => void }) {
  const saved = useSavedJobs();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  // Search after a short pause in typing.
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const savedJobs = saved.data?.items.map((s) => s.job) ?? [];

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-200" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="cl-pick-title" className="flex max-h-[min(640px,calc(100dvh-2rem))] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 px-6 py-4">
          <div>
            <h2 id="cl-pick-title" className="flex items-center gap-2 text-[17px] font-bold text-neutral-950">
              <PenLine className="h-4 w-4 text-accent-strong" /> Write a cover letter
            </h2>
            <p className="mt-0.5 text-[13px] text-neutral-500">Which job is it for? Moxie writes it from your resume and that posting.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 focus-within:border-neutral-400 focus-within:bg-white">
            <Search className="h-4 w-4 shrink-0 text-neutral-400" />
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Search jobs by title or company"
              aria-label="Search jobs by title or company"
              className="w-full bg-transparent py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onPaste}
            className="mt-2 flex w-full items-center gap-3 rounded-xl border border-dashed border-neutral-300 px-3 py-2.5 text-left transition-colors hover:border-accent-light hover:bg-accent-soft/30 cursor-pointer"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
              <ClipboardPaste className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-neutral-950">Job not listed here?</span>
              <span className="block text-[12.5px] text-neutral-500">Paste its job description instead</span>
            </span>
          </button>
        </div>

        <div className="min-h-[200px] flex-1 overflow-y-auto px-3 pb-4 pt-3">
          {q ? (
            <SearchResults q={q} onPick={onPick} />
          ) : saved.isPending ? (
            <p className="flex items-center gap-2 px-3 py-6 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your saved jobs...
            </p>
          ) : savedJobs.length === 0 ? (
            <p className="px-3 py-6 text-[13.5px] leading-relaxed text-neutral-500">
              Search for the job above. Jobs you save from your matches show up here too, ready to pick.
            </p>
          ) : (
            <>
              <p className="px-3 pb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-neutral-400">Your saved jobs</p>
              <ul className="space-y-0.5">
                {savedJobs.map((job) => (
                  <JobRow key={job.id} job={job} onPick={onPick} saved />
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The cover letter tool: `open()` starts it (Pro: pick a job, then write;
 * Free: the paywall), and `node` renders whatever is open.
 */
export function useCoverLetterTool() {
  const { data: subscription } = useSubscriptionStatus();
  // Pro, or Free's one free letter.
  const isPro = canWriteCoverLetter(subscription);
  const [step, setStep] = useState<"closed" | "pick" | "paste" | "paywall">("closed");
  const [job, setJob] = useState<JobSummary | null>(null);

  const open = () => setStep(isPro ? "pick" : "paywall");
  const close = () => {
    setStep("closed");
    setJob(null);
  };

  const node = (
    <>
      {step === "pick" && !job && <JobPicker onPick={setJob} onPaste={() => setStep("paste")} onClose={close} />}
      {step === "paste" && <PastedCoverLetterModal onClose={close} onUpgrade={() => setStep("paywall")} />}
      {step === "pick" && job && (
        <CoverLetterModal
          jobId={job.id}
          jobTitle={job.title}
          companyName={job.companyName}
          onClose={close}
          onUpgrade={() => {
            setJob(null);
            setStep("paywall");
          }}
        />
      )}
      <ProUpgradeModal isOpen={step === "paywall"} onClose={close} reason={PRO_REASON} title="Write cover letters with Pro" />
    </>
  );
  return { open, node };
}
