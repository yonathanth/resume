"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Crown, Inbox, Loader2, RefreshCw, Search, Settings2, Target } from "lucide-react";
import { ApiError, isPaidPlan } from "@/lib/api";
import type { TrackerStatus } from "@/lib/jobs-api";
import { useJobMatches, useJobPreferences, useRefreshMatches, useSavedJobs } from "@/hooks/use-jobs";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { ProUpgradeModal } from "@/components/dashboard/ProUpgradeModal";
import { JobCard, JobCardSkeleton } from "./JobCard";
import { JobDetailPane, type JobDetailContext } from "./JobDetailPane";
import { JobPreferencesModal } from "./JobPreferencesModal";
import { JobsSplit, Pager } from "./JobsSplit";
import { EMPTY_SEARCH, SearchJobs, type SearchState } from "./SearchJobs";
import { STATUS_LABEL, TRACKER_STATUSES } from "./job-format";

type Tab = "matches" | "search" | "tracker";
const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "matches", label: "Matches", icon: Target },
  { id: "search", label: "Search", icon: Search },
  { id: "tracker", label: "Saved & applied", icon: Bookmark },
];
const MATCHES_PAGE_SIZE = 20;

function since(iso: string | null): string {
  if (!iso) return "";
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} hour${hours === 1 ? "" : "s"} ago` : `${Math.round(hours / 24)} days ago`;
}

/** First visit: what matching does, and the way in. */
function MatchesSetup({ onStart, onBrowse }: { onStart: () => void; onBrowse: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-b from-accent-mid to-accent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
        <Target className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-[19px] font-bold tracking-tight text-neutral-950">Find jobs that fit you</h2>
      <p className="mt-2 max-w-xs text-[13.5px] leading-relaxed text-neutral-600">
        Tell us which CV to use and what you&apos;re after. We&apos;ll rank thousands of jobs by how well they fit, and say why.
      </p>
      <button type="button" onClick={onStart} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer">
        Get my matches
      </button>
      <button type="button" onClick={onBrowse} className="mt-2 px-3 py-2 text-[13px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer">
        Or browse all jobs
      </button>
    </div>
  );
}

/** The inline card where Free's full matches end. */
function UnlockMatchesCard({ total, freeLimit, onUpgrade }: { total: number; freeLimit: number; onUpgrade: () => void }) {
  return (
    <div className="mx-4 my-3 rounded-2xl border border-accent-border bg-[linear-gradient(135deg,#fff2eb_0%,#ffffff_75%)] p-4">
      <p className="flex items-center gap-1.5 text-[14px] font-bold text-neutral-950">
        <Crown className="h-4 w-4 text-accent-strong" /> {Math.max(0, total - freeLimit)} more matches scored for you
      </p>
      <p className="mt-1 text-[12.5px] leading-snug text-neutral-600">Free shows your top {freeLimit}. Pro shows every score, why you fit, and what to fix.</p>
      <button type="button" onClick={onUpgrade} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-2 text-[13px] font-semibold text-white hover:bg-neutral-800 cursor-pointer">
        Unlock all matches
      </button>
    </div>
  );
}

export function JobsWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "matches") as Tab;
  const selectedId = params.get("job");

  const { data: subscription } = useSubscriptionStatus();
  const isPro = isPaidPlan(subscription);
  const prefs = useJobPreferences();
  const saved = useSavedJobs();
  const refresh = useRefreshMatches();
  const [matchesPage, setMatchesPage] = useState(1);
  const matches = useJobMatches(matchesPage, MATCHES_PAGE_SIZE);
  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH);
  const [trackerFilter, setTrackerFilter] = useState<TrackerStatus | "all">("all");
  const [prefsOpen, setPrefsOpen] = useState(params.get("preferences") === "1");
  const [paywall, setPaywall] = useState<string | null>(null);
  const [refreshNote, setRefreshNote] = useState<string | null>(null);

  // Tab and selected job live in the URL, so Back and links work.
  const setUrl = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      next.delete("preferences");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );
  const selectJob = (id: string | null) => setUrl({ job: id });
  const setTab = (t: Tab) => setUrl({ tab: t === "matches" ? null : t, job: null });

  const savedStatus = useMemo(() => {
    const map = new Map<string, TrackerStatus>();
    for (const s of saved.data?.items ?? []) map.set(s.job.id, s.status);
    return map;
  }, [saved.data]);

  const state = prefs.data?.matches.status;
  const hasProfile = state !== undefined && state !== "needs_profile";

  const runRefresh = useCallback(() => {
    setRefreshNote(null);
    refresh.mutate(undefined, {
      onSuccess: () => setMatchesPage(1),
      onError: (err) => setRefreshNote(err instanceof ApiError ? err.message : "Couldn't update your matches just now."),
    });
  }, [refresh]);

  // Stale matches (new jobs arrived, or the CV changed) are redone once per visit.
  const autoRefreshed = useRef(false);
  useEffect(() => {
    if (state === "stale" && !autoRefreshed.current && !refresh.isPending) {
      autoRefreshed.current = true;
      runRefresh();
    }
  }, [state, refresh.isPending, runRefresh]);

  const ctx: JobDetailContext = {
    signedIn: true,
    isPro,
    hasProfile,
    savedStatus: selectedId ? savedStatus.get(selectedId) : undefined,
    matchingCvId: prefs.data?.preferences.cvDocumentId ?? prefs.data?.cvs[0]?.id ?? null,
    onSetup: () => setPrefsOpen(true),
    onUpgrade: (reason) => setPaywall(reason ?? "Every match, a tailored CV and cover letter for each job, and daily alerts."),
  };

  // ── The list for the current tab
  let list: React.ReactNode;
  if (tab === "search") {
    list = <SearchJobs state={search} onChange={setSearch} selectedId={selectedId} onSelect={selectJob} savedStatus={(id) => savedStatus.get(id)} />;
  } else if (tab === "tracker") {
    const items = (saved.data?.items ?? []).filter((s) => trackerFilter === "all" || s.status === trackerFilter);
    list = (
      <div>
        <div className="sticky top-0 z-10 flex gap-1.5 overflow-x-auto border-b border-neutral-200 bg-white px-4 py-3">
          {(["all", ...TRACKER_STATUSES] as const).map((s) => {
            const count = s === "all" ? (saved.data?.total ?? 0) : (saved.data?.counts[s] ?? 0);
            const on = trackerFilter === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setTrackerFilter(s)}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[12.5px] font-semibold cursor-pointer ${on ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 text-neutral-700 hover:border-neutral-300"}`}
              >
                {s === "all" ? "All" : STATUS_LABEL[s]} <span className={on ? "text-neutral-300" : "text-neutral-400"}>{count}</span>
              </button>
            );
          })}
        </div>
        {saved.data?.limit != null && (
          <p className="border-b border-neutral-100 px-5 py-2.5 text-[12.5px] text-neutral-500">
            {saved.data.total} of {saved.data.limit} saved on Free.{" "}
            <button type="button" onClick={() => ctx.onUpgrade("Save and track as many jobs as you like with Pro.")} className="font-semibold text-neutral-900 underline underline-offset-2 cursor-pointer">
              Save more with Pro
            </button>
          </p>
        )}
        {saved.isPending ? (
          Array.from({ length: 4 }, (_, i) => <JobCardSkeleton key={i} />)
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-8 py-14 text-center">
            <Bookmark className="h-8 w-8 text-neutral-300" />
            <p className="mt-3 text-sm font-semibold text-neutral-800">{trackerFilter === "all" ? "No saved jobs yet" : `Nothing in ${STATUS_LABEL[trackerFilter as TrackerStatus]}`}</p>
            <p className="mt-1 text-[13px] text-neutral-500">Save jobs you like and track each application here, from applied to offer.</p>
          </div>
        ) : (
          items.map((s) => <JobCard key={s.job.id} job={s.job} selected={s.job.id === selectedId} onSelect={() => selectJob(s.job.id)} status={STATUS_LABEL[s.status]} />)
        )}
      </div>
    );
  } else {
    const data = matches.data;
    const updating = refresh.isPending;
    list =
      prefs.isPending ? (
        Array.from({ length: 6 }, (_, i) => <JobCardSkeleton key={i} />)
      ) : prefs.isError ? (
        <div className="flex flex-col items-center px-8 py-14 text-center">
          <p className="text-sm font-semibold text-neutral-800">Couldn&apos;t load your matches</p>
          <p className="mt-1 text-[13px] text-neutral-500">{prefs.error instanceof ApiError ? prefs.error.message : "Please try again in a moment."}</p>
          <button type="button" onClick={() => prefs.refetch()} className="mt-4 rounded-lg border border-neutral-200 px-3 py-2 text-[13px] font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer">
            Try again
          </button>
        </div>
      ) : !hasProfile ? (
        <MatchesSetup onStart={() => setPrefsOpen(true)} onBrowse={() => setTab("search")} />
      ) : (
        <div>
          <div className="sticky top-0 z-10 border-b border-neutral-200 bg-white px-5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-neutral-950">{data ? `${data.total} ${data.total === 1 ? "match" : "matches"}` : "Your matches"}</p>
                <p className="truncate text-[12px] text-neutral-500">
                  {updating ? "Finding new matches..." : data?.matchedAt ? `Updated ${since(data.matchedAt)}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={runRefresh} disabled={updating} title="Update matches" className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer disabled:opacity-50">
                  <RefreshCw className={`h-4 w-4 ${updating ? "animate-spin" : ""}`} />
                </button>
                <button type="button" onClick={() => setPrefsOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-neutral-300 cursor-pointer">
                  <Settings2 className="h-4 w-4" /> Preferences
                </button>
              </div>
            </div>
            {refreshNote && <p className="mt-2 text-[12.5px] font-medium text-amber-700">{refreshNote}</p>}
          </div>
          {updating && !data?.items.length ? (
            <div className="flex flex-col items-center px-8 py-14 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
              <p className="mt-3 text-sm font-semibold text-neutral-900">Reading thousands of jobs against your CV</p>
              <p className="mt-1 text-[13px] text-neutral-500">This takes about 15 seconds.</p>
            </div>
          ) : matches.isPending ? (
            Array.from({ length: 6 }, (_, i) => <JobCardSkeleton key={i} />)
          ) : !data || data.items.length === 0 ? (
            <div className="flex flex-col items-center px-8 py-14 text-center">
              <Inbox className="h-8 w-8 text-neutral-300" />
              <p className="mt-3 text-sm font-semibold text-neutral-800">No matches with these preferences yet</p>
              <p className="mt-1 text-[13px] text-neutral-500">Try more countries, any workplace, or other job titles.</p>
              <button type="button" onClick={() => setPrefsOpen(true)} className="mt-4 rounded-lg border border-neutral-200 px-3 py-2 text-[13px] font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer">
                Edit preferences
              </button>
            </div>
          ) : (
            <>
              {data.items.map((m, i) => {
                const rank = (data.page - 1) * data.pageSize + i;
                const status = savedStatus.get(m.job.id);
                return (
                  <React.Fragment key={m.job.id}>
                    {data.plan === "free" && rank === data.freeLimit && (
                      <UnlockMatchesCard total={data.total} freeLimit={data.freeLimit} onUpgrade={() => ctx.onUpgrade("See every match's score and why you fit, not just your top " + data.freeLimit + ".")} />
                    )}
                    <JobCard
                      job={m.job}
                      selected={m.job.id === selectedId}
                      onSelect={() => selectJob(m.job.id)}
                      score={m.score}
                      locked={m.locked}
                      reason={m.reason}
                      status={status ? STATUS_LABEL[status] : undefined}
                    />
                  </React.Fragment>
                );
              })}
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setMatchesPage} />
            </>
          )}
        </div>
      );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-neutral-200 bg-white px-3 sm:px-4">
        {TABS.map((t) => {
          const Icon = t.icon;
          const on = t.id === tab;
          const count = t.id === "tracker" ? saved.data?.total : undefined;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={on ? "page" : undefined}
              className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-3.5 text-sm font-semibold transition-colors cursor-pointer ${on ? "text-neutral-950" : "text-neutral-500 hover:text-neutral-900"}`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {count ? <span className="rounded-full bg-neutral-100 px-1.5 text-[11px] font-bold text-neutral-600">{count}</span> : null}
              {on && <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />}
            </button>
          );
        })}
      </div>

      <JobsSplit
        hasSelection={Boolean(selectedId)}
        list={list}
        detail={selectedId ? <JobDetailPane key={selectedId} jobId={selectedId} onBack={() => selectJob(null)} ctx={ctx} /> : null}
      />

      {prefsOpen && prefs.data && (
        <JobPreferencesModal
          data={prefs.data}
          isPro={isPro}
          firstTime={!hasProfile}
          onClose={() => setPrefsOpen(false)}
          onUpgrade={(reason) => setPaywall(reason)}
          onSaved={() => {
            setPrefsOpen(false);
            setTab("matches");
            runRefresh();
          }}
        />
      )}
      <ProUpgradeModal isOpen={paywall !== null} onClose={() => setPaywall(null)} reason={paywall ?? undefined} title="Get the job, faster, with Pro" />
    </div>
  );
}
