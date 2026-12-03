"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Crown, ExternalLink, GripVertical, Search, StickyNote, Target, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import type { SavedJob, TrackerStatus } from "@/lib/jobs-api";
import { useSaveJob, useSavedJobs } from "@/hooks/use-jobs";
import { CompanyAvatar } from "./JobCard";
import { JobDetailPane } from "./JobDetailPane";
import { useJobDetailContext } from "./PublicJobs";
import { STATUS_LABEL, TRACKER_STATUSES, shortLocation } from "./job-format";

// The application tracker: a column per stage, Saved → Applied →
// Interviewing → Offer → Rejected. Cards move by dragging, or with the arrows
// (phones, keyboard). A card opens the job in a side panel with your notes.

const COLUMN_TONE: Record<TrackerStatus, string> = {
  saved: "bg-neutral-400",
  applied: "bg-sky-500",
  interviewing: "bg-violet-500",
  offer: "bg-emerald-500",
  rejected: "bg-rose-400",
};

function shortDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function TrackerCard({
  item,
  onOpen,
  onMove,
  onDragStart,
}: {
  item: SavedJob;
  onOpen: () => void;
  onMove: (to: TrackerStatus) => void;
  onDragStart: () => void;
}) {
  const i = TRACKER_STATUSES.indexOf(item.status);
  const prev = TRACKER_STATUSES[i - 1];
  const next = TRACKER_STATUSES[i + 1];
  const { job } = item;
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", job.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      className="group rounded-xl border border-neutral-200 bg-white p-3 shadow-[0_6px_16px_-12px_rgba(15,17,21,0.35)] transition-shadow hover:shadow-[0_12px_24px_-14px_rgba(15,17,21,0.4)]"
    >
      <button type="button" onClick={onOpen} className="block w-full text-left cursor-pointer">
        <div className="flex items-start gap-2.5">
          <CompanyAvatar name={job.companyName} size={30} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-neutral-950">{job.title}</p>
            <p className="mt-0.5 truncate text-[12px] text-neutral-500">
              {job.companyName}
              {job.locationText ? ` · ${shortLocation(job.locationText, 1)}` : ""}
            </p>
          </div>
          <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-neutral-300 opacity-0 group-hover:opacity-100" />
        </div>
        {item.note && (
          <p className="mt-2 flex gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[12px] leading-snug text-amber-900">
            <StickyNote className="mt-px h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-2">{item.note}</span>
          </p>
        )}
      </button>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] text-neutral-500">
        <span>
          {item.appliedAt ? `Applied ${shortDate(item.appliedAt)}` : `Saved ${shortDate(item.createdAt)}`}
          {job.closedAt ? " · closed" : ""}
        </span>
        <span className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!prev}
            onClick={() => prev && onMove(prev)}
            title={prev ? `Move to ${STATUS_LABEL[prev]}` : undefined}
            aria-label={prev ? `Move to ${STATUS_LABEL[prev]}` : "First stage"}
            className="rounded p-1 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!next}
            onClick={() => next && onMove(next)}
            title={next ? `Move to ${STATUS_LABEL[next]}` : undefined}
            aria-label={next ? `Move to ${STATUS_LABEL[next]}` : "Last stage"}
            className="rounded p-1 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
    </div>
  );
}

/** The opened card: your notes and stage on top, then the job itself. */
function TrackerDrawer({ item, onClose }: { item: SavedJob; onClose: () => void }) {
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
          <p className="min-w-0 truncate text-[14px] font-semibold text-neutral-900">{item.job.title}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="ml-auto rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer">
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
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TrackerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = saved.data?.items ?? [];
  const open = items.find((s) => s.job.id === openId) ?? null;
  const move = (jobId: string, status: TrackerStatus) => {
    setError(null);
    saveJob.mutate({ jobId, status }, { onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't move that job.") });
  };

  const total = saved.data?.total ?? 0;
  const counts = saved.data?.counts;
  const inProgress = (counts?.applied ?? 0) + (counts?.interviewing ?? 0) + (counts?.offer ?? 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-neutral-200 bg-white px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-[17px] font-bold text-neutral-950">Your applications</h2>
          <p className="text-[13px] text-neutral-500">
            {total ? `${total} ${total === 1 ? "job" : "jobs"} · ${inProgress} in progress` : "Save jobs and follow each application from applied to offer."}
          </p>
        </div>
        {saved.data?.limit != null && (
          <p className="flex items-center gap-1.5 text-[12.5px] text-neutral-500">
            <Crown className="h-3.5 w-3.5 text-accent-strong" />
            {saved.data.total} of {saved.data.limit} on Free.
            <Link href="/dashboard/upgrade" className="font-semibold text-neutral-900 underline underline-offset-2">
              Track more with Pro
            </Link>
          </p>
        )}
        <Link href="/dashboard/jobs" className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-[13px] font-semibold text-neutral-700 hover:border-neutral-300">
          <Target className="h-4 w-4" /> Find more jobs
        </Link>
      </div>
      {error && <p className="bg-red-50 px-6 py-2 text-[13px] font-medium text-red-700">{error}</p>}

      {saved.isPending ? (
        <div className="flex gap-4 overflow-hidden p-5 sm:p-6">
          {TRACKER_STATUSES.map((s) => (
            <div key={s} className="h-64 w-72 shrink-0 animate-pulse rounded-2xl bg-neutral-100" />
          ))}
        </div>
      ) : saved.isError ? (
        <div className="p-8 text-sm text-neutral-600">
          Couldn&apos;t load your applications.{" "}
          <button type="button" onClick={() => saved.refetch()} className="font-semibold underline cursor-pointer">
            Try again
          </button>
        </div>
      ) : total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong">
            <Search className="h-6 w-6" />
          </span>
          <p className="mt-4 text-[15px] font-semibold text-neutral-900">Nothing tracked yet</p>
          <p className="mt-1 max-w-sm text-[13.5px] text-neutral-500">Save a job from your matches or search, and it lands here. Move it along as you apply and interview.</p>
          <Link href="/dashboard/jobs" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800">
            See your matches <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-4 overflow-x-auto p-5 sm:p-6">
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
                  const current = items.find((s) => s.job.id === jobId);
                  if (jobId && current && current.status !== status) move(jobId, status);
                }}
                className={`flex w-64 shrink-0 flex-col rounded-2xl border p-3 transition-colors lg:w-auto lg:min-w-[210px] lg:flex-1 lg:shrink ${
                  over === status ? "border-accent-border bg-accent-soft/40" : "border-neutral-200 bg-neutral-100/60"
                }`}
              >
                <header className="mb-3 flex items-center gap-2 px-1">
                  <span className={`h-2 w-2 rounded-full ${COLUMN_TONE[status]}`} />
                  <h3 className="text-[13.5px] font-bold text-neutral-900">{STATUS_LABEL[status]}</h3>
                  <span className="rounded-full bg-white px-1.5 text-[11.5px] font-semibold text-neutral-500">{column.length}</span>
                </header>
                <div className="flex min-h-[80px] flex-1 flex-col gap-2.5 overflow-y-auto">
                  {column.map((item) => (
                    <TrackerCard
                      key={item.job.id}
                      item={item}
                      onOpen={() => setOpenId(item.job.id)}
                      onMove={(to) => move(item.job.id, to)}
                      onDragStart={() => setDragging(item.job.id)}
                    />
                  ))}
                  {column.length === 0 && <p className="px-1 py-4 text-center text-[12px] text-neutral-400">Drop a job here</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {open && <TrackerDrawer key={open.job.id} item={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
