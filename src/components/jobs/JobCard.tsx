"use client";

import React from "react";
import { Flame, Lock } from "lucide-react";
import type { JobSummary } from "@/lib/jobs-api";
import { getAvatarColor } from "@/lib/utils";
import { EMPLOYMENT_LABEL, WORKPLACE_LABEL, isNewJob, languageLabel, postedAgo, salaryText, scoreTone, shortLocation } from "./job-format";

/** The employer's initial on a colored tile (job boards give no logos). */
export function CompanyAvatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`flex shrink-0 items-center justify-center rounded-lg text-white font-bold ${getAvatarColor(name)}`}
    >
      <span style={{ fontSize: Math.round(size * 0.42) }}>{name.trim().charAt(0).toUpperCase() || "?"}</span>
    </span>
  );
}

/** "82% match", or a locked badge for Free past its top matches. */
export function MatchBadge({ score, locked, size = "sm" }: { score: number | null; locked?: boolean; size?: "sm" | "md" }) {
  const pad = size === "md" ? "px-2.5 py-1 text-[12.5px]" : "px-2 py-0.5 text-[11.5px]";
  if (locked || score === null) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 font-semibold text-neutral-500 ${pad}`} title="Upgrade to Pro to see this score">
        <Lock className="h-3 w-3" />
        <span className="blur-[3px] select-none">88%</span>
      </span>
    );
  }
  const tone = scoreTone(score);
  return <span className={`inline-flex items-center rounded-full border font-bold tabular-nums ${tone.border} ${tone.bg} ${tone.text} ${pad}`}>{score}% match</span>;
}

export function JobCard({
  job,
  selected,
  onSelect,
  score,
  locked,
  reason,
  status,
}: {
  job: JobSummary;
  selected: boolean;
  onSelect: () => void;
  /** Matches only: the score, or locked. */
  score?: number | null;
  locked?: boolean;
  reason?: string | null;
  /** Its tracker stage, when saved. */
  status?: string;
}) {
  // "Remote" once, not "Remote · Remote" when the location already says it.
  const workplace = WORKPLACE_LABEL[job.workplaceType];
  const showWorkplace = workplace && !(job.locationText ?? "").toLowerCase().includes(workplace.toLowerCase());
  const facts = [shortLocation(job.locationText), showWorkplace ? workplace : null, job.employmentType ? EMPLOYMENT_LABEL[job.employmentType] : null]
    .filter(Boolean)
    .join(" · ");
  const salary = salaryText(job);
  const showMatch = score !== undefined || locked;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={`relative w-full border-b border-neutral-100 px-5 py-4 text-left transition-colors cursor-pointer ${
        selected ? "bg-accent-soft/50" : "bg-white hover:bg-neutral-50"
      }`}
    >
      {selected && <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-accent" />}
      <div className="flex items-center gap-2 min-h-[20px]">
        {isNewJob(job) && (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent-strong">
            <Flame className="h-3.5 w-3.5" /> New
          </span>
        )}
        {languageLabel(job.language) && (
          <span className="rounded-full border border-neutral-200 px-2 py-0.5 text-[10.5px] font-semibold text-neutral-600">In {languageLabel(job.language)}</span>
        )}
        {status && (
          <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-white">{status}</span>
        )}
        {showMatch && (
          <span className="ml-auto">
            <MatchBadge score={score ?? null} locked={locked} />
          </span>
        )}
      </div>
      <h3 className={`mt-1 text-[15px] leading-snug ${selected ? "font-bold text-neutral-950" : "font-semibold text-neutral-900"}`}>{job.title}</h3>
      <div className="mt-2 flex items-center gap-2.5">
        <CompanyAvatar name={job.companyName} size={30} />
        <div className="min-w-0 text-[13px] leading-tight">
          <p className="truncate font-medium text-neutral-800">{job.companyName}</p>
          <p className="truncate text-neutral-500">
            {postedAgo(job)}
            {facts ? ` · ${facts}` : ""}
          </p>
        </div>
      </div>
      {salary && <p className="mt-1.5 text-[12.5px] font-medium text-neutral-700">{salary}</p>}
      {reason && <p className="mt-2 line-clamp-2 text-[12.5px] leading-snug text-neutral-600">{reason}</p>}
    </button>
  );
}

export function JobCardSkeleton() {
  return (
    <div className="border-b border-neutral-100 px-5 py-4">
      <div className="h-3 w-16 rounded bg-neutral-100 animate-pulse" />
      <div className="mt-2 h-4 w-3/4 rounded bg-neutral-100 animate-pulse" />
      <div className="mt-3 flex items-center gap-2.5">
        <div className="h-[30px] w-[30px] rounded-lg bg-neutral-100 animate-pulse" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3 w-1/3 rounded bg-neutral-100 animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-neutral-100 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
