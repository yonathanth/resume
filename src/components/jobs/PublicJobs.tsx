"use client";

import React, { useCallback, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { hasSession, isPaidPlan } from "@/lib/api";
import type { JobCategory } from "@/lib/jobs-api";
import { useMediaQuery } from "@/hooks/use-media-query";
import { browserMarketCountry, CATEGORY_CHIPS } from "./job-format";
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
    onUpgrade: (r) => (signedIn ? setReason(r ?? "Every match, a tailored resume and cover letter for each job.") : router.push("/pricing")),
  };
  const paywall = <ProUpgradeModal isOpen={reason !== null} onClose={() => setReason(null)} reason={reason ?? undefined} title="Get the job, faster, with Pro" />;
  return { ctx, paywall };
}

const isCategory = (v: string | null): v is JobCategory => CATEGORY_CHIPS.some((c) => c.key === v);

/**
 * /jobs: search every open job, signed in or not. A visitor's first search
 * starts in their own country (from the browser), and on a wide screen the
 * first job is open beside the list rather than an empty panel.
 */
export function PublicJobs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedId = params.get("job");
  const category = params.get("category");
  // No country in the link: start in the visitor's own, from the browser (they
  // can switch to "All countries"). This part renders only in the browser (it
  // reads the URL under Suspense), so the guess can go in the first state.
  const [search, setSearch] = useState<SearchState>(() => ({
    ...EMPTY_SEARCH,
    q: params.get("q") ?? "",
    category: isCategory(category) ? category : "",
    country: params.get("country") ?? browserMarketCountry() ?? "",
  }));
  const { ctx, paywall } = useJobDetailContext(selectedId);
  const wide = useMediaQuery("(min-width: 768px)");

  const select = useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (id) next.set("job", id);
      else next.delete("job");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  return (
    <>
      <JobsSplit
        variant="page"
        hasSelection={Boolean(selectedId)}
        list={
          <SearchJobs
            state={search}
            onChange={setSearch}
            selectedId={selectedId}
            onSelect={select}
            savedStatus={() => ctx.savedStatus}
            autoSelectFirst={wide}
          />
        }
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
