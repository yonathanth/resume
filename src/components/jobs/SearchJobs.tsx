"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import type { EmploymentType, JobCategory, JobSearchParams, TrackerStatus, WorkplaceType } from "@/lib/jobs-api";
import { useJobSearch } from "@/hooks/use-jobs";
import { JobCard, JobCardSkeleton } from "./JobCard";
import { Pager } from "./JobsSplit";
import { CATEGORY_CHIPS, EMPLOYMENT_LABEL, MARKET_COUNTRIES, STATUS_LABEL, WORKPLACE_LABEL } from "./job-format";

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
  /** A kind of work from the chips, or "" for any. */
  category: JobCategory | "";
  country: string;
  workplace: Exclude<WorkplaceType, "unknown">[];
  employmentType: EmploymentType[];
  postedWithinDays: number;
  page: number;
}

export const EMPTY_SEARCH: SearchState = { q: "", category: "", country: "", workplace: [], employmentType: [], postedWithinDays: 0, page: 1 };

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

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-neutral-400">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/**
 * Search every open job: title or company, country, a kind of work, and
 * filters, then the results. With `autoSelectFirst`, the first result opens
 * when nothing is selected (a wide screen shows it beside the list).
 */
export function SearchJobs({
  state,
  onChange,
  selectedId,
  onSelect,
  savedStatus,
  autoSelectFirst = false,
}: {
  state: SearchState;
  onChange: (next: SearchState) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  savedStatus?: (jobId: string) => TrackerStatus | undefined;
  autoSelectFirst?: boolean;
}) {
  const [text, setText] = useState(state.q);
  const [showFilters, setShowFilters] = useState(false);
  // The filters float over the list (they don't push it down); a click
  // outside the search bar or Escape closes them.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showFilters) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setShowFilters(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowFilters(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showFilters]);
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
    category: state.category || undefined,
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
  const remoteOn = state.workplace.includes("remote");

  // Where the caller asks (wide screens): nothing open yet, open the first
  // result; and when the visitor changes the search and the open job isn't
  // in the new results, open the new first one. A job opened from a link
  // stays open on arrival, wherever it is in the list.
  const searchKey = JSON.stringify({ ...state, page: undefined });
  // The search the last settled results were for (null until the first arrive).
  const settledFor = useRef<string | null>(null);
  const ids = data?.items.map((j) => j.id).join(",") ?? "";
  useEffect(() => {
    if (!autoSelectFirst || !ids || isFetching) return;
    const list = ids.split(",");
    const searchChanged = settledFor.current !== null && settledFor.current !== searchKey;
    settledFor.current = searchKey;
    if (!selectedId || (searchChanged && !list.includes(selectedId))) onSelect(list[0]);
  }, [autoSelectFirst, selectedId, ids, isFetching, searchKey, onSelect]);

  return (
    <div>
      <div ref={barRef} className="sticky top-0 z-10 border-b border-neutral-200 bg-white px-4 pb-2.5 pt-3">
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
        {/* Kinds of work, one tap each (tap again to clear), and Remote. Scrolls sideways. */}
        <div className="scrollbar-none -mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4" role="group" aria-label="Kind of work">
          <Chip on={remoteOn} onClick={() => set({ workplace: toggle(state.workplace, "remote") })}>
            Remote
          </Chip>
          {CATEGORY_CHIPS.map((c) => (
            <Chip key={c.key} on={state.category === c.key} onClick={() => set({ category: state.category === c.key ? "" : c.key })}>
              {c.label}
            </Chip>
          ))}
        </div>
        {showFilters && (
          <div
            role="dialog"
            aria-label="Filters"
            className="absolute inset-x-3 top-full z-20 mt-1.5 space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-[0_18px_40px_-18px_rgba(15,17,21,0.35)]"
          >
            <FilterGroup label="Workplace">
              {(["remote", "hybrid", "onsite"] as const).map((w) => (
                <Chip key={w} on={state.workplace.includes(w)} onClick={() => set({ workplace: toggle(state.workplace, w) })}>
                  {WORKPLACE_LABEL[w]}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup label="Job type">
              {(Object.keys(EMPLOYMENT_LABEL) as EmploymentType[]).map((t) => (
                <Chip key={t} on={state.employmentType.includes(t)} onClick={() => set({ employmentType: toggle(state.employmentType, t) })}>
                  {EMPLOYMENT_LABEL[t]}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup label="Date posted">
              {DATE_OPTIONS.map((o) => (
                <Chip key={o.value} on={state.postedWithinDays === o.value} onClick={() => set({ postedWithinDays: o.value })}>
                  {o.label}
                </Chip>
              ))}
            </FilterGroup>
            <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
              <button
                type="button"
                onClick={() => set({ workplace: [], employmentType: [], postedWithinDays: 0 })}
                disabled={filterCount === 0}
                className="text-[13px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer disabled:cursor-default disabled:opacity-40"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="rounded-lg bg-neutral-950 px-4 py-2 text-[13px] font-semibold text-white hover:bg-neutral-800 cursor-pointer"
              >
                {data ? `Show ${data.total.toLocaleString()} ${data.total === 1 ? "job" : "jobs"}` : "Done"}
              </button>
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
          {(state.category || state.q || state.country || filterCount > 0) && (
            <button
              type="button"
              onClick={() => onChange({ ...EMPTY_SEARCH })}
              className="mt-4 rounded-lg border border-neutral-200 px-3 py-2 text-[13px] font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer"
            >
              Show all jobs
            </button>
          )}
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
