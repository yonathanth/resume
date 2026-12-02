"use client";

import React, { useEffect, useState } from "react";
import { MapPin, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import type { EmploymentType, JobSearchParams, TrackerStatus, WorkplaceType } from "@/lib/jobs-api";
import { useJobSearch } from "@/hooks/use-jobs";
import { JobCard, JobCardSkeleton } from "./JobCard";
import { Pager } from "./JobsSplit";
import { EMPLOYMENT_LABEL, MARKET_COUNTRIES, STATUS_LABEL, WORKPLACE_LABEL } from "./job-format";

const PAGE_SIZE = 20;
const DATE_OPTIONS = [
  { value: 0, label: "Any time" },
  { value: 1, label: "Past 24 hours" },
  { value: 3, label: "Past 3 days" },
  { value: 7, label: "Past week" },
  { value: 30, label: "Past month" },
];

export interface SearchState {
  q: string;
  country: string;
  workplace: Exclude<WorkplaceType, "unknown">[];
  employmentType: EmploymentType[];
  postedWithinDays: number;
  page: number;
}

export const EMPTY_SEARCH: SearchState = { q: "", country: "", workplace: [], employmentType: [], postedWithinDays: 0, page: 1 };

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`shrink-0 rounded-full border px-2.5 py-1 text-[12.5px] font-semibold transition-colors cursor-pointer ${
        on ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
      }`}
    >
      {children}
    </button>
  );
}

/** Search every open job: title or company, country, and filters, then the results. */
export function SearchJobs({
  state,
  onChange,
  selectedId,
  onSelect,
  savedStatus,
}: {
  state: SearchState;
  onChange: (next: SearchState) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  savedStatus?: (jobId: string) => TrackerStatus | undefined;
}) {
  const [text, setText] = useState(state.q);
  const [showFilters, setShowFilters] = useState(false);
  // The query changed from outside (a reset, a link): show it in the box.
  const [shownQ, setShownQ] = useState(state.q);
  if (state.q !== shownQ) {
    setShownQ(state.q);
    if (text.trim() !== state.q) setText(state.q);
  }

  // Typing searches after a short pause.
  useEffect(() => {
    if (text === state.q) return;
    const id = setTimeout(() => onChange({ ...state, q: text.trim(), page: 1 }), 350);
    return () => clearTimeout(id);
  }, [text, state, onChange]);

  const params: JobSearchParams = {
    q: state.q || undefined,
    country: state.country || undefined,
    workplace: state.workplace,
    employmentType: state.employmentType,
    postedWithinDays: state.postedWithinDays || undefined,
    page: state.page,
    pageSize: PAGE_SIZE,
  };
  const { data, isPending, isFetching, isError } = useJobSearch(params);
  const filterCount = state.workplace.length + state.employmentType.length + (state.postedWithinDays ? 1 : 0);
  const set = (patch: Partial<SearchState>) => onChange({ ...state, ...patch, page: patch.page ?? 1 });
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-neutral-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 focus-within:border-neutral-400 focus-within:bg-white">
          <Search className="h-4 w-4 shrink-0 text-neutral-400" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Job title or company"
            aria-label="Search jobs by title or company"
            className="w-full bg-transparent py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          {text && (
            <button type="button" aria-label="Clear search" onClick={() => setText("")} className="rounded p-0.5 text-neutral-400 hover:text-neutral-800 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-neutral-200 px-2.5">
            <MapPin className="h-4 w-4 shrink-0 text-neutral-400" />
            <select
              aria-label="Country"
              value={state.country}
              onChange={(e) => set({ country: e.target.value })}
              className="w-full min-w-0 bg-transparent py-2 text-sm text-neutral-800 focus:outline-none cursor-pointer"
            >
              <option value="">All countries</option>
              {MARKET_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold cursor-pointer ${
              showFilters || filterCount ? "border-neutral-950 text-neutral-950" : "border-neutral-200 text-neutral-700 hover:border-neutral-300"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters{filterCount ? ` (${filterCount})` : ""}
          </button>
        </div>
        {showFilters && (
          <div className="mt-3 space-y-3 border-t border-neutral-100 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {(["remote", "hybrid", "onsite"] as const).map((w) => (
                <Chip key={w} on={state.workplace.includes(w)} onClick={() => set({ workplace: toggle(state.workplace, w) })}>
                  {WORKPLACE_LABEL[w]}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(EMPLOYMENT_LABEL) as EmploymentType[]).map((t) => (
                <Chip key={t} on={state.employmentType.includes(t)} onClick={() => set({ employmentType: toggle(state.employmentType, t) })}>
                  {EMPLOYMENT_LABEL[t]}
                </Chip>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="Date posted"
                value={state.postedWithinDays}
                onChange={(e) => set({ postedWithinDays: Number(e.target.value) })}
                className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[13px] text-neutral-800 focus:outline-none cursor-pointer"
              >
                {DATE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {filterCount > 0 && (
                <button type="button" onClick={() => set({ workplace: [], employmentType: [], postedWithinDays: 0 })} className="text-[13px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer">
                  Clear filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <p className="text-[15px] font-bold text-neutral-950">{data ? `${data.total.toLocaleString()} ${data.total === 1 ? "job" : "jobs"}` : "Jobs"}</p>
        {isFetching && !isPending && <span className="text-[12px] text-neutral-400">Updating...</span>}
      </div>

      {isPending ? (
        Array.from({ length: 6 }, (_, i) => <JobCardSkeleton key={i} />)
      ) : isError ? (
        <p className="px-5 py-8 text-sm text-neutral-600">Couldn&apos;t load jobs just now. Please try again.</p>
      ) : data.items.length === 0 ? (
        <div className="flex flex-col items-center px-8 py-14 text-center">
          <SearchX className="h-8 w-8 text-neutral-300" />
          <p className="mt-3 text-sm font-semibold text-neutral-800">No jobs match that</p>
          <p className="mt-1 text-[13px] text-neutral-500">Try fewer words, another country, or fewer filters.</p>
        </div>
      ) : (
        <>
          {data.items.map((job) => {
            const status = savedStatus?.(job.id);
            return <JobCard key={job.id} job={job} selected={job.id === selectedId} onSelect={() => onSelect(job.id)} status={status ? STATUS_LABEL[status] : undefined} />;
          })}
          <Pager page={state.page} pageSize={PAGE_SIZE} total={data.total} onPage={(page) => set({ page })} />
        </>
      )}
    </div>
  );
}
