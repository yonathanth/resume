"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Briefcase, Loader2, X } from "lucide-react";
import { getJobPreferences, saveJobPreferences } from "@/lib/jobs-api";
import { JOB_MATCHES_KEY, JOB_PREFERENCES_KEY } from "@/hooks/use-jobs";

/** A beat longer than the editor's autosave (AUTOSAVE_DELAY_MS), so the last edit is in. */
const AFTER_AUTOSAVE_MS = 1800;

/**
 * On a resume a flow has just written: "See jobs that fit this resume".
 * Makes it the resume job matching uses, then opens the matches (the
 * "No resume? Build one with AI" quick start ends here).
 */
export function SeeJobsForResume({ cvDocumentId }: { cvDocumentId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "going" | "closed">("idle");
  if (state === "closed") return null;

  const go = async () => {
    setState("going");
    try {
      const [{ preferences }] = await Promise.all([getJobPreferences(), new Promise((r) => setTimeout(r, AFTER_AUTOSAVE_MS))]);
      await saveJobPreferences({ ...preferences, cvDocumentId });
      await queryClient.invalidateQueries({ queryKey: JOB_PREFERENCES_KEY });
      queryClient.invalidateQueries({ queryKey: JOB_MATCHES_KEY });
    } catch {
      // Matching can still be pointed at it from the Jobs page; go anyway.
    }
    router.push("/dashboard/jobs");
  };

  return (
    <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full bg-neutral-950 py-1.5 pl-1.5 pr-2 text-white shadow-[0_16px_36px_-14px_rgba(15,17,21,0.55)] animate-in fade-in slide-in-from-bottom-2 duration-300">
      <button
        type="button"
        onClick={() => void go()}
        disabled={state === "going"}
        className="group inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13.5px] font-semibold hover:bg-white/10 cursor-pointer disabled:cursor-wait"
      >
        {state === "going" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Briefcase className="h-4 w-4 text-accent-light" />}
        See jobs that fit this resume
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </button>
      <button type="button" onClick={() => setState("closed")} aria-label="Not now" className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
