"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Crown, FileText, Layers, Wand2, X } from "lucide-react";
import { deleteCvDocument, getCvDocument, type GenerateCvMismatch } from "@/lib/api";
import { linkTailoredResume, type JobDetail } from "@/lib/jobs-api";
import { useAnalyzeExisting, useRefineCv } from "@/hooks/use-cv-generation";
import { CV_DRAFTS_QUERY_KEY } from "@/hooks/use-cv-drafts";
import { jobDocumentsKey, useJobPreferences } from "@/hooks/use-jobs";
import { useProGate } from "@/hooks/use-pro-gate";
import { ProUpgradeModal } from "@/components/dashboard/ProUpgradeModal";
import { AiWaitLoader, JobMismatchDialog, flowErrorMessage, useAiDone } from "@/components/dashboard/create-flow/FlowUI";
import { DEFAULT_TEMPLATE_ID } from "@/components/dashboard/create-flow/types";
import { jobPostingText } from "./job-format";

// "Tailor my resume" on a job's page, without leaving it: pick what to start
// from (the resume matching uses, by default; on Pro a career profile too),
// and Moxie rewrites a copy for this job right here, from the posting itself
// (nothing to paste). The original stays as it is. The copy is recorded
// against the job, so the page then shows it, ready to open, download or tailor again.

/** Writing strength the full Tailor flow uses too (how far to tailor is fixed in the backend's rules). */
const TAILOR_ENHANCEMENT_LEVEL = 0.7;

type Source = { kind: "cv" | "profile"; id: string };
const sameSource = (a: Source | null, b: Source) => a?.kind === b.kind && a.id === b.id;

function SourceOption({
  selected,
  onSelect,
  icon: Icon,
  title,
  hint,
  badge,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
  badge?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
        selected ? "border-neutral-950 bg-neutral-50 ring-1 ring-neutral-950" : "border-neutral-200 hover:border-neutral-300"
      }`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-neutral-950 text-white" : "bg-neutral-100 text-neutral-600"}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-neutral-950">{title}</span>
        {hint && <span className="block truncate text-[12.5px] text-neutral-500">{hint}</span>}
      </span>
      {badge}
    </button>
  );
}

/**
 * The tailoring for one job: `start()` (asks what to start from when there's
 * a choice, else goes straight to Moxie), and `node` to render.
 */
export function useTailorForJob({
  job,
  isPro,
  onSetup,
  onUpgrade,
  onTailored,
}: {
  job: JobDetail;
  isPro: boolean;
  /** No resume to tailor yet: open the setup (it takes an upload). */
  onSetup: () => void;
  onUpgrade: (reason: string) => void;
  /** The tailored copy's id, once it's saved and recorded against the job. */
  onTailored: (cvId: string) => void;
}) {
  const prefs = useJobPreferences();
  const queryClient = useQueryClient();
  const analyzeExisting = useAnalyzeExisting();
  const refine = useRefineCv();
  const proGate = useProGate();
  const { done: aiDone, celebrate } = useAiDone();
  const [choosing, setChoosing] = useState(false);
  const [source, setSource] = useState<Source | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState<GenerateCvMismatch | null>(null);

  const cvs = prefs.data?.cvs ?? [];
  const profiles = prefs.data?.careerProfiles ?? [];
  const matchingProfileId = isPro ? prefs.data?.preferences.careerProfileId : null;
  const matchingCvId = prefs.data?.preferences.cvDocumentId ?? cvs[0]?.id ?? null;
  // What matching reads is the default: the profile (Pro), else the matching resume.
  const defaultSource: Source | null = matchingProfileId ? { kind: "profile", id: matchingProfileId } : matchingCvId ? { kind: "cv", id: matchingCvId } : null;

  const run = async (from: Source) => {
    setChoosing(false);
    setError(null);
    setRunning(true);
    let copyId: string | null = null;
    try {
      const templateId = from.kind === "cv" ? ((await getCvDocument(from.id)).templateId ?? DEFAULT_TEMPLATE_ID) : DEFAULT_TEMPLATE_ID;
      const payLater = proGate.payLater();
      const copy = await analyzeExisting.mutateAsync({
        ...(from.kind === "cv" ? { sourceCvId: from.id } : { sourceProfileId: from.id }),
        templateId,
        flowType: "tailor",
        payLater,
      });
      copyId = copy.cvDocumentId;
      if (!copyId) throw new Error("Couldn't make a copy of your resume. Please try again.");
      const result = await refine.mutateAsync({
        cvDocumentId: copyId,
        templateId,
        sourceText: copy.sourceText,
        jobDescription: jobPostingText(job),
        requiresRewrite: true,
        enhancementLevel: TAILOR_ENHANCEMENT_LEVEL,
        flowType: "tailor",
        payLater,
      });
      if ("mismatch" in result) {
        await deleteCvDocument(copyId).catch(() => undefined);
        setMismatch(result);
        return;
      }
      const tailoredId = copyId;
      await linkTailoredResume(job.id, tailoredId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: CV_DRAFTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: jobDocumentsKey(job.id) }),
      ]);
      await celebrate("tailor");
      onTailored(tailoredId);
    } catch (err) {
      // Nothing usable was written: don't leave an untailored copy behind.
      if (copyId) await deleteCvDocument(copyId).catch(() => undefined);
      if (proGate.isProRequired(err, () => void run(from))) return;
      setError(flowErrorMessage(err, "Couldn't tailor your resume. Please try again."));
    } finally {
      setRunning(false);
    }
  };

  const start = () => {
    setError(null);
    if (!defaultSource && !(isPro && profiles.length > 0)) return onSetup();
    // One thing to start from: straight to Moxie. More: let them choose.
    if (cvs.length + (isPro ? profiles.length : 0) <= 1 && defaultSource) return void run(defaultSource);
    setSource(defaultSource);
    setChoosing(true);
  };

  const sourceHint = (cv: { headline: string | null; title: string | null }) => (cv.title && cv.headline ? cv.headline : undefined);

  const node = (
    <>
      {(running || aiDone) && <AiWaitLoader wait="tailor" done={aiDone !== null} />}
      {choosing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-200" onMouseDown={(e) => e.target === e.currentTarget && setChoosing(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="tailor-job-title" className="flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-100 px-6 py-4">
              <div className="min-w-0">
                <h2 id="tailor-job-title" className="text-[17px] font-bold text-neutral-950">
                  Tailor for this job
                </h2>
                <p className="truncate text-[13px] text-neutral-500">
                  {job.title} at {job.companyName}
                </p>
              </div>
              <button type="button" onClick={() => setChoosing(false)} aria-label="Close" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div role="radiogroup" aria-label="Start from" className="flex-1 space-y-2 overflow-y-auto px-6 py-5">
              <p className="mb-1 text-[13px] text-neutral-600">Which resume should Moxie start from? She rewrites a copy for this job; the original stays as it is.</p>
              {cvs.map((cv) => {
                const option: Source = { kind: "cv", id: cv.id };
                return (
                  <SourceOption
                    key={cv.id}
                    selected={sameSource(source, option)}
                    onSelect={() => setSource(option)}
                    icon={FileText}
                    title={cv.title || cv.headline || "Untitled resume"}
                    hint={sourceHint(cv)}
                    badge={sameSource(defaultSource, option) ? <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-strong">Used for matches</span> : null}
                  />
                );
              })}
              {profiles.length > 0 && (
                <>
                  <p className="pt-2 text-[11.5px] font-semibold uppercase tracking-wide text-neutral-400">Career profiles</p>
                  {profiles.map((p) => {
                    const option: Source = { kind: "profile", id: p.id };
                    return (
                      <SourceOption
                        key={p.id}
                        selected={sameSource(source, option)}
                        onSelect={() => (isPro ? setSource(option) : onUpgrade("Tailor from any of your career profiles with Pro."))}
                        icon={Layers}
                        title={p.title}
                        hint="Everything in this profile, not one resume"
                        badge={
                          !isPro ? (
                            <Crown className="h-4 w-4 shrink-0 text-accent-strong" />
                          ) : sameSource(defaultSource, option) ? (
                            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-strong">Used for matches</span>
                          ) : null
                        }
                      />
                    );
                  })}
                </>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-neutral-100 px-6 py-4">
              <button type="button" onClick={() => setChoosing(false)} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => source && void run(source)}
                disabled={!source}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
              >
                <Wand2 className="h-4 w-4" /> Tailor my resume
              </button>
            </div>
          </div>
        </div>
      )}
      <ProUpgradeModal isOpen={proGate.isPaywallOpen} onClose={proGate.closePaywall} paywall={proGate.paywall} onPayLater={proGate.canPayLater() ? proGate.continuePayLater : undefined} />
      <JobMismatchDialog
        mismatch={mismatch}
        onClose={() => setMismatch(null)}
        options={[
          {
            label: "Try a different resume",
            onClick: () => {
              setMismatch(null);
              setSource(defaultSource);
              setChoosing(true);
            },
          },
          { label: "Keep my resume as it is", onClick: () => setMismatch(null) },
        ]}
      />
    </>
  );

  return { start, running, error, node };
}
