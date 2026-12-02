"use client";

import React, { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { hasSession, isPaidPlan } from "@/lib/api";
import { useJobPreferences, useSavedJobs } from "@/hooks/use-jobs";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { ProUpgradeModal } from "@/components/dashboard/ProUpgradeModal";
import { JobDetailPane, type JobDetailContext } from "./JobDetailPane";
import { JobsSplit } from "./JobsSplit";
import { EMPTY_SEARCH, SearchJobs, type SearchState } from "./SearchJobs";

/** What a job page needs to know about the visitor (signed out works too). */
export function useJobDetailContext(selectedId: string | null): { ctx: JobDetailContext; paywall: React.ReactNode } {
  const router = useRouter();
  const mounted = useHasMounted();
  const signedIn = mounted && hasSession();
  const { data: subscription } = useSubscriptionStatus();
  const prefs = useJobPreferences();
  const saved = useSavedJobs();
  const [reason, setReason] = useState<string | null>(null);
  const status = prefs.data?.matches.status;
  const ctx: JobDetailContext = {
    signedIn,
    isPro: isPaidPlan(subscription),
    hasProfile: status !== undefined && status !== "needs_profile",
    savedStatus: selectedId ? saved.data?.items.find((s) => s.job.id === selectedId)?.status : undefined,
    matchingCvId: prefs.data?.preferences.cvDocumentId ?? prefs.data?.cvs[0]?.id ?? null,
    onSetup: () => router.push("/dashboard/jobs?preferences=1"),
    onUpgrade: (r) => (signedIn ? setReason(r ?? "Every match, a tailored CV and cover letter for each job.") : router.push("/pricing")),
  };
  const paywall = <ProUpgradeModal isOpen={reason !== null} onClose={() => setReason(null)} reason={reason ?? undefined} title="Get the job, faster, with Pro" />;
  return { ctx, paywall };
}

/** /jobs: search every open job, signed in or not. */
export function PublicJobs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedId = params.get("job");
  const [search, setSearch] = useState<SearchState>({ ...EMPTY_SEARCH, q: params.get("q") ?? "", country: params.get("country") ?? "" });
  const { ctx, paywall } = useJobDetailContext(selectedId);

  const select = (id: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (id) next.set("job", id);
    else next.delete("job");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  return (
    <>
      <JobsSplit
        hasSelection={Boolean(selectedId)}
        list={<SearchJobs state={search} onChange={setSearch} selectedId={selectedId} onSelect={select} savedStatus={() => ctx.savedStatus} />}
        detail={selectedId ? <JobDetailPane key={selectedId} jobId={selectedId} onBack={() => select(null)} ctx={ctx} /> : null}
      />
      {paywall}
    </>
  );
}

/** /jobs/[id]: one job on its own page. */
export function PublicJobPage({ jobId }: { jobId: string }) {
  const { ctx, paywall } = useJobDetailContext(jobId);
  return (
    <>
      <JobDetailPane jobId={jobId} ctx={ctx} />
      {paywall}
    </>
  );
}
