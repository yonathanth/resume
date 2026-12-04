"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, Crown, Kanban, List, Search, StickyNote, Target, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import type { SavedJob, TrackerStatus } from "@/lib/jobs-api";
import { useSaveJob, useSavedJobs } from "@/hooks/use-jobs";
import { useMediaQuery } from "@/hooks/use-media-query";
import { CARD_SHADOW } from "@/components/dashboard/action-cards";
import { DashboardMoxie } from "@/components/dashboard/DashboardMoxie";
import { CompanyAvatar } from "./JobCard";
import { JobDetailPane } from "./JobDetailPane";
import { useJobDetailContext } from "./PublicJobs";
import { STATUS_LABEL, TRACKER_STATUSES, shortLocation } from "./job-format";

// The application tracker, in the dashboard's look (Home, the Builder): a row
// of stages with their counts, then your jobs. Two views:
//   List  — one row per job with its stage picker; always on phones. The stage
//           tiles filter it.
//   Board — a column per stage (drag a card, or use its stage picker); the
//           default from 1280px wide.
// Opening a job shows your notes and the job itself in a side panel.

const STAGE_TONE: Record<TrackerStatus, { dot: string; pill: string; tile: string }> = {
  saved: { dot: "bg-neutral-400", pill: "border-neutral-200 bg-neutral-50 text-neutral-700", tile: "text-neutral-700" },
  applied: { dot: "bg-sky-500", pill: "border-sky-200 bg-sky-50 text-sky-800", tile: "text-sky-700" },
  interviewing: { dot: "bg-violet-500", pill: "border-violet-200 bg-violet-50 text-violet-800", tile: "text-violet-700" },
  offer: { dot: "bg-emerald-500", pill: "border-emerald-200 bg-emerald-50 text-emerald-800", tile: "text-emerald-700" },
  rejected: { dot: "bg-rose-400", pill: "border-rose-200 bg-rose-50 text-rose-800", tile: "text-rose-700" },
};

type View = "list" | "board";
type Filter = TrackerStatus | "all";

function shortDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function dateLine(item: SavedJob): string {
  return `${item.appliedAt ? `Applied ${shortDate(item.appliedAt)}` : `Saved ${shortDate(item.createdAt)}`}${item.job.closedAt ? " · no longer listed" : ""}`;
}

/** The job's stage as a coloured pill that's also its picker. */
function StagePicker({ status, onChange, label }: { status: TrackerStatus; onChange: (s: TrackerStatus) => void; label: string }) {
  const tone = STAGE_TONE[status];
  return (
    <span className={`relative inline-flex shrink-0 items-center rounded-full border ${tone.pill}`}>
      <span className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      <select
        aria-label={label}
        value={status}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value as TrackerStatus)}
        className="cursor-pointer appearance-none rounded-full bg-transparent py-1 pl-6 pr-7 text-[12.5px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
      >
        {TRACKER_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 opacity-60" />
    </span>
  );
}

/** A job in the list: who, where, when, and its stage. */
function ListRow({ item, onOpen, onMove }: { item: SavedJob; onOpen: () => void; onMove: (to: TrackerStatus) => void }) {
  const { job } = item;
  return (
    <li className="border-b border-neutral-100 last:border-b-0">
      <div className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-neutral-50/80 sm:gap-4 sm:px-5">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer sm:gap-4">
          <CompanyAvatar name={job.companyName} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-neutral-950">{job.title}</span>
            <span className="block truncate text-[13px] text-neutral-500">
              {job.companyName}
              {job.locationText ? ` · ${shortLocation(job.locationText, 1)}` : ""}
            </span>
            <span className="mt-0.5 flex items-center gap-2 text-[12px] text-neutral-400">
              {dateLine(item)}
              {item.note && (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <StickyNote className="h-3 w-3" /> Note
                </span>
              )}
            </span>
          </span>
        </button>
        <StagePicker status={item.status} onChange={onMove} label={`Stage for ${job.title}`} />
      </div>
    </li>
  );
}

/** A job on the board: drag it to another column, or pick its stage. */
function BoardCard({ item, onOpen, onMove, onDragStart }: { item: SavedJob; onOpen: () => void; onMove: (to: TrackerStatus) => void; onDragStart: () => void }) {
  const { job } = item;
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", job.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      className={`rounded-lg border border-neutral-200 bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:border-neutral-300 cursor-grab active:cursor-grabbing ${CARD_SHADOW}`}
    >
      <button type="button" onClick={onOpen} className="block w-full text-left cursor-pointer">
        <div className="flex items-start gap-2.5">
          <CompanyAvatar name={job.companyName} size={32} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-neutral-950">{job.title}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-neutral-500">{job.companyName}</p>
          </div>
        </div>
        {item.note && (
          <p className="mt-2.5 flex gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[12px] leading-snug text-amber-900">
            <StickyNote className="mt-px h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-2">{item.note}</span>
          </p>
        )}
      </button>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="truncate text-[11.5px] text-neutral-400">{dateLine(item)}</span>
        <StagePicker status={item.status} onChange={onMove} label={`Stage for ${job.title}`} />
      </div>
    </div>
  );
}

/** The opened job: your notes and stage on top, then the job itself. */
function TrackerDrawer({ item, onClose, onMove }: { item: SavedJob; onClose: () => void; onMove: (to: TrackerStatus) => void }) {
  const { ctx, paywall } = useJobDetailContext(item.job.id);
  const saveJob = useSaveJob();
  const [note, setNote] = useState(item.note ?? "");
  const [savedNote, setSavedNote] = useState(item.note ?? "");
  const saveNote = () => {
    if (note === savedNote) return;
    saveJob.mutate({ jobId: item.job.id, note: note.trim() || null }, { onSuccess: () => setSavedNote(note) });
  };
  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-neutral-950/40 animate-in fade-in duration-150" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={item.job.title} className="flex h-full w-full max-w-3xl flex-col bg-[#fbfbfb] shadow-2xl animate-in slide-in-from-right duration-200">
        <div className="flex items-center gap-3 border-b border-neutral-200 bg-white px-5 py-3">
          <p className="min-w-0 flex-1 truncate text-[14px] font-semibold text-neutral-900">{item.job.title}</p>
          <StagePicker status={item.status} onChange={onMove} label="Stage" />
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="border-b border-neutral-200 bg-white px-5 py-4">
            <label className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-neutral-500" htmlFor="tracker-note">
              <StickyNote className="h-3.5 w-3.5" /> Your notes
            </label>
            <textarea
              id="tracker-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 2000))}
              onBlur={saveNote}
              rows={3}
              placeholder="Who you spoke to, interview dates, what to follow up on..."
              className="mt-2 w-full resize-y rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
            />
            <p className="mt-1 h-4 text-[11.5px] text-neutral-400">{saveJob.isPending ? "Saving..." : note !== savedNote ? "Saves when you click away" : savedNote ? "Saved" : ""}</p>
          </div>
          <JobDetailPane jobId={item.job.id} ctx={ctx} />
        </div>
      </div>
      {paywall}
    </div>
  );
}

export function TrackerBoard() {
  const saved = useSavedJobs();
  const saveJob = useSaveJob();
  // Five columns need room beside the sidebar: the board is offered from 1280px.
  const wide = useMediaQuery("(min-width: 1280px)");
  const [chosenView, setChosenView] = useState<View | null>(null);
  const view: View = wide ? (chosenView ?? "board") : "list";
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TrackerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const all = saved.data?.items ?? [];
  const q = query.trim().toLowerCase();
  const items = q ? all.filter((s) => s.job.title.toLowerCase().includes(q) || s.job.companyName.toLowerCase().includes(q)) : all;
  const open = all.find((s) => s.job.id === openId) ?? null;
  const counts = saved.data?.counts;
  const total = saved.data?.total ?? 0;
  const move = (jobId: string, status: TrackerStatus) => {
    setError(null);
    saveJob.mutate({ jobId, status }, { onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't move that job. Please try again.") });
  };

  // The list shows one stage when a tile is picked (the board shows them all).
  const listItems = view === "list" && filter !== "all" ? items.filter((s) => s.status === filter) : items;

  return (
    <div className="mx-auto w-full max-w-7xl px-5 pb-10 pt-6 sm:px-10 sm:pt-8 lg:px-14">
      {/* Stages at a glance: each a count; in the list, a filter. */}
      {/* Phones: one row that scrolls sideways; wider: five across. */}
      <div className="scrollbar-none -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-3 sm:overflow-visible sm:px-0">
        {TRACKER_STATUSES.map((s) => {
          const active = view === "list" && filter === s;
          const Tag = view === "list" ? "button" : "div";
          return (
            <Tag
              key={s}
              {...(view === "list" ? { type: "button" as const, onClick: () => setFilter(active ? "all" : s), "aria-pressed": active } : {})}
              className={`min-w-[112px] shrink-0 rounded-lg border bg-white px-3.5 py-3 text-left transition-colors sm:min-w-0 ${CARD_SHADOW} ${
                active ? "border-neutral-950 ring-1 ring-neutral-950" : "border-neutral-200"
              } ${view === "list" ? "cursor-pointer hover:border-neutral-300" : ""}`}
            >
              <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-neutral-500">
                <span className={`h-1.5 w-1.5 rounded-full ${STAGE_TONE[s].dot}`} />
                {STATUS_LABEL[s]}
              </span>
              <span className={`mt-1 block text-2xl font-bold tabular-nums tracking-tight ${counts?.[s] ? STAGE_TONE[s].tile : "text-neutral-300"}`}>
                {saved.isPending ? "–" : (counts?.[s] ?? 0)}
              </span>
            </Tag>
          );
        })}
      </div>

      {/* Free's cap on saved jobs */}
      {saved.data?.limit != null && (
        <p className="mt-4 flex flex-wrap items-center gap-1.5 rounded-lg border border-accent-border/60 bg-accent-soft/40 px-3.5 py-2.5 text-[13px] text-neutral-700">
          <Crown className="h-4 w-4 text-accent-strong" />
          {saved.data.total} of {saved.data.limit} saved jobs on Free.
          <Link href="/dashboard/upgrade" className="font-semibold text-neutral-950 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-950">
            Track as many as you like with Pro
          </Link>
        </p>
      )}

      {/* Toolbar: search, the view (wide screens), and more jobs */}
      <div className="mt-6 mb-5 flex items-center gap-2.5">
        <div className="relative min-w-0 flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by job or company"
            aria-label="Search your applications"
            disabled={total === 0}
            className="h-10 w-full rounded-lg border border-neutral-300 bg-white pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:bg-neutral-50"
          />
        </div>
        {wide && (
          <div role="radiogroup" aria-label="View" className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5">
            {(
              [
                { id: "board", label: "Board", Icon: Kanban },
                { id: "list", label: "List", Icon: List },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={view === id}
                onClick={() => setChosenView(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                  view === id ? "bg-neutral-950 text-white" : "text-neutral-600 hover:text-neutral-950"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        )}
        <Link
          href="/dashboard/jobs"
          aria-label="Find more jobs"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-neutral-950 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 sm:w-auto sm:px-4 lg:ml-auto"
        >
          <Target className="h-4 w-4" />
          <span className="hidden whitespace-nowrap sm:inline">Find more jobs</span>
        </Link>
      </div>
      {error && <p className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700">{error}</p>}

      {saved.isPending ? (
        <div className={`overflow-hidden rounded-lg border border-neutral-200 bg-white ${CARD_SHADOW}`}>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-neutral-100 px-5 py-4 last:border-b-0">
              <div className="h-10 w-10 rounded-lg bg-neutral-100 animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/2 rounded bg-neutral-100 animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-neutral-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : saved.isError ? (
        <div className="rounded-lg border border-neutral-200 bg-white px-6 py-10 text-center text-sm text-neutral-600">
          Couldn&apos;t load your applications.{" "}
          <button type="button" onClick={() => saved.refetch()} className="font-semibold text-neutral-950 underline cursor-pointer">
            Try again
          </button>
        </div>
      ) : total === 0 ? (
        <div className="rounded-3xl border border-neutral-200/80 bg-neutral-50 px-6 py-12 text-center">
          <DashboardMoxie animation="emptyFolder" size={120} className="mx-auto -mt-4 mb-2" />
          <h3 className="text-sm font-bold text-neutral-950">Nothing tracked yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-neutral-500">Save a job from your matches or a search, and it lands here. Move it along as you apply and interview.</p>
          <Link href="/dashboard/jobs" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800">
            <Target className="h-4 w-4" /> See your matches
          </Link>
        </div>
      ) : view === "list" ? (
        listItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-300 bg-white/60 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-neutral-900">{q ? "No jobs match that search" : `Nothing in ${STATUS_LABEL[filter as TrackerStatus]} yet`}</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              className="mt-4 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[13px] font-semibold text-neutral-800 hover:border-neutral-400 cursor-pointer"
            >
              Show all jobs
            </button>
          </div>
        ) : (
          <ul className={`overflow-hidden rounded-lg border border-neutral-200 bg-white ${CARD_SHADOW}`}>
            {listItems.map((item) => (
              <ListRow key={item.job.id} item={item} onOpen={() => setOpenId(item.job.id)} onMove={(to) => move(item.job.id, to)} />
            ))}
          </ul>
        )
      ) : (
        <div className="grid grid-cols-5 gap-3">
          {TRACKER_STATUSES.map((status) => {
            const column = items.filter((s) => s.status === status);
            return (
              <section
                key={status}
                aria-label={STATUS_LABEL[status]}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(status);
                }}
                onDragLeave={() => setOver((o) => (o === status ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  const jobId = e.dataTransfer.getData("text/plain") || dragging;
                  setOver(null);
                  setDragging(null);
                  const current = all.find((s) => s.job.id === jobId);
                  if (jobId && current && current.status !== status) move(jobId, status);
                }}
                className={`flex min-h-[320px] min-w-0 flex-col rounded-lg border p-2.5 transition-colors ${
                  over === status ? "border-accent-border bg-accent-soft/40" : "border-neutral-200/80 bg-neutral-50"
                }`}
              >
                <header className="mb-2.5 flex items-center gap-2 px-1.5 pt-1">
                  <span className={`h-2 w-2 rounded-full ${STAGE_TONE[status].dot}`} />
                  <h3 className="text-[13.5px] font-semibold text-neutral-700">{STATUS_LABEL[status]}</h3>
                  <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11.5px] font-semibold text-neutral-500 ring-1 ring-neutral-200">{column.length}</span>
                </header>
                <div className="flex flex-1 flex-col gap-2.5">
                  {column.map((item) => (
                    <BoardCard
                      key={item.job.id}
                      item={item}
                      onOpen={() => setOpenId(item.job.id)}
                      onMove={(to) => move(item.job.id, to)}
                      onDragStart={() => setDragging(item.job.id)}
                    />
                  ))}
                  {column.length === 0 && (
                    <p className="flex flex-1 items-center justify-center rounded-md border border-dashed border-neutral-200 px-2 py-6 text-center text-[12px] text-neutral-400">
                      Drag a job here
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {open && <TrackerDrawer key={open.job.id} item={open} onClose={() => setOpenId(null)} onMove={(to) => move(open.job.id, to)} />}
    </div>
  );
}
