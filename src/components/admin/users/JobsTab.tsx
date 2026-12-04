"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BellRing, RefreshCw } from "lucide-react";
import { refreshUserMatches, setUserJobAlerts, type AdminJobBrief, type JobAlertFrequency, type UserDetail } from "@/lib/admin-api";
import { formatDateTime, formatNumber, formatRelative } from "@/lib/admin-format";
import { ActionDialog, Badge, Button, Card, EmptyState, INPUT, LABEL, Note, type BadgeTone } from "@/components/admin/ui";
import { useCan } from "@/components/admin/AdminShell";
import { useToast } from "@/components/Toaster";
import { EMPLOYMENT_LABEL, SENIORITY_LABEL, STATUS_LABEL, TRACKER_STATUSES, WORKPLACE_LABEL, countryName } from "@/components/jobs/job-format";
import type { EmploymentType, Seniority, TrackerStatus, WorkplaceType } from "@/lib/jobs-api";
import { useUserAction } from "./shared";

// One user's job search: what they're after, their matches and tracker, and
// their alert emails. Admins can work their matches out again, or change how
// often they get alerts (e.g. when they ask by email to stop them).

const ALERT_LABEL: Record<JobAlertFrequency, string> = { daily: "Daily", weekly: "Weekly", off: "Off" };

const STATUS_TONE: Record<string, BadgeTone> = { saved: "neutral", applied: "info", interviewing: "accent", offer: "good", rejected: "bad" };

function scoreTone(score: number): BadgeTone {
  return score >= 75 ? "good" : score >= 55 ? "warn" : "neutral";
}

function JobLink({ job }: { job: AdminJobBrief }) {
  return (
    <div className="min-w-0">
      <Link href={`/jobs/${job.id}`} target="_blank" className="inline-flex items-center gap-1 font-semibold text-neutral-900 hover:underline">
        <span className="truncate">{job.title}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
      </Link>
      <div className="truncate text-xs text-neutral-500">
        {job.companyName}
        {job.locationText ? ` · ${job.locationText}` : ""}
        {job.closedAt && <span className="ml-1.5 text-rose-600">· closed</span>}
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-neutral-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-neutral-900">{children}</dd>
    </div>
  );
}

const anyOr = (items: string[], label: (v: string) => string) => (items.length ? items.map(label).join(", ") : <span className="text-neutral-400">Any</span>);

export function JobsTab({ detail }: { detail: UserDetail }) {
  const { jobs, access, account } = detail;
  const prefs = jobs.preferences;
  const id = account.id;
  const canWrite = useCan("users:write");
  const run = useUserAction(id);
  const toast = useToast();
  const [dialog, setDialog] = useState<"refresh" | "alerts" | null>(null);
  const [frequency, setFrequency] = useState<JobAlertFrequency>(prefs?.alertFrequency ?? "weekly");

  if (!prefs) {
    return (
      <Card>
        <EmptyState title="No job search yet" description="This user hasn't set up job search or added a resume for matching." />
      </Card>
    );
  }

  const saved = TRACKER_STATUSES.map((s) => [s, jobs.savedByStatus[s] ?? 0] as const);
  const savedTotal = saved.reduce((sum, [, n]) => sum + n, 0);
  // Daily alerts need Pro; on Free a daily choice is sent weekly (the backend's effectiveFrequency).
  const dailyOnFree = prefs.alertFrequency === "daily" && !access.isPro;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Matches", jobs.matches, prefs.matchedAt ? `Worked out ${formatRelative(prefs.matchedAt)}` : "Not worked out yet"],
          ["Fits opened", jobs.fitsOpened, "Full fit analyses"],
          ["Saved jobs", savedTotal, `${formatNumber((jobs.savedByStatus.applied ?? 0) + (jobs.savedByStatus.interviewing ?? 0) + (jobs.savedByStatus.offer ?? 0))} applied or further`],
          ["Cover letters", jobs.coverLetters, "Written for jobs"],
          ["Job alerts", ALERT_LABEL[prefs.alertFrequency], prefs.alertsSentAt ? `Last sent ${formatRelative(prefs.alertsSentAt)}` : "None sent yet"],
        ].map(([label, value, hint]) => (
          <div key={label as string} className="rounded-lg border border-neutral-300 bg-white px-4 py-3.5">
            <div className="text-xs font-semibold text-neutral-500">{label}</div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-neutral-950">{typeof value === "number" ? formatNumber(value) : value}</div>
            <div className="mt-0.5 text-xs text-neutral-500">{hint}</div>
          </div>
        ))}
      </div>

      <Card
        title="What they're looking for"
        description={`Set up ${formatRelative(prefs.createdAt)}`}
        actions={
          canWrite ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={!prefs.matching} onClick={() => setDialog("refresh")}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh matches
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setFrequency(prefs.alertFrequency);
                  setDialog("alerts");
                }}
              >
                <BellRing className="h-3.5 w-3.5" /> Change alerts
              </Button>
            </div>
          ) : null
        }
      >
        {!prefs.matching && (
          <div className="mb-4">
            <Note tone="warn">No resume to match on yet, so they have no matches. They need to add a resume on the jobs page.</Note>
          </div>
        )}
        {dailyOnFree && (
          <div className="mb-4">
            <Note>They chose daily alerts, but daily needs Pro: on Free they get them weekly.</Note>
          </div>
        )}
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Fact label="Job titles">{anyOr(prefs.targetTitles, (t) => t)}</Fact>
          <Fact label="Countries">{anyOr(prefs.countries, countryName)}</Fact>
          <Fact label="Workplace">{anyOr(prefs.workplaceTypes, (w) => WORKPLACE_LABEL[w as WorkplaceType] || w)}</Fact>
          <Fact label="Employment">{anyOr(prefs.employmentTypes, (e) => EMPLOYMENT_LABEL[e as EmploymentType] ?? e)}</Fact>
          <Fact label="Seniority">{prefs.seniority ? (SENIORITY_LABEL[prefs.seniority as Seniority] ?? prefs.seniority) : <span className="text-neutral-400">From their resume</span>}</Fact>
          <Fact label="Minimum salary">
            {prefs.salaryMin ? `${formatNumber(prefs.salaryMin)} ${prefs.salaryCurrency ?? ""} a year` : <span className="text-neutral-400">None</span>}
          </Fact>
        </dl>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Top matches" description={`Their best ${jobs.topMatches.length} of ${formatNumber(jobs.matches)}`} padded={false}>
          {jobs.topMatches.length === 0 ? (
            <EmptyState title="No matches" />
          ) : (
            <ul className="divide-y divide-neutral-100">
              {jobs.topMatches.map((m) => (
                <li key={m.job.id} className="flex items-start gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <JobLink job={m.job} />
                    {m.reason && <p className="mt-1 line-clamp-2 text-xs text-neutral-600">{m.reason}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone={scoreTone(m.score)}>{m.score}%</Badge>
                    {m.analyzedAt && <span className="text-[11px] text-neutral-400">Fit opened</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Tracker"
          description={saved
            .filter(([, n]) => n > 0)
            .map(([s, n]) => `${n} ${STATUS_LABEL[s as TrackerStatus].toLowerCase()}`)
            .join(" · ") || "Nothing saved yet"}
          padded={false}
        >
          {jobs.saved.length === 0 ? (
            <EmptyState title="No saved jobs" />
          ) : (
            <ul className="divide-y divide-neutral-100">
              {jobs.saved.map((s) => (
                <li key={s.job.id} className="flex items-start gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <JobLink job={s.job} />
                    {s.note && <p className="mt-1 line-clamp-2 text-xs text-neutral-600">{s.note}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone={STATUS_TONE[s.status] ?? "neutral"}>{STATUS_LABEL[s.status as TrackerStatus] ?? s.status}</Badge>
                    <span className="text-[11px] text-neutral-400" title={formatDateTime(s.updatedAt)}>
                      {formatRelative(s.updatedAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ActionDialog
        open={dialog === "refresh"}
        title="Refresh job matches"
        description={
          <>
            Works <strong>{account.email}</strong>&apos;s matches out again from their resume and preferences: one embedding and one AI ranking call, as when they
            refresh it themselves (their hourly limit doesn&apos;t apply). Fits they already opened are kept while their resume and preferences are unchanged.
          </>
        }
        confirmLabel="Refresh matches"
        onClose={() => setDialog(null)}
        onConfirm={(reason) =>
          run(() => refreshUserMatches(id, reason || undefined), {
            success: (r) => toast.success("Matches refreshed", { description: `${formatNumber(r.matched)} matches${r.aiRanked ? "" : " (the AI ranking didn't run)"}.` }),
            error: "Couldn't refresh the matches",
          })
        }
      />

      <ActionDialog
        open={dialog === "alerts"}
        title="Change job alerts"
        description={
          <>
            How often <strong>{account.email}</strong> gets job alert emails. They can change it back in their job preferences.
          </>
        }
        confirmLabel="Save"
        requireReason
        onClose={() => setDialog(null)}
        onConfirm={(reason) => run(() => setUserJobAlerts(id, frequency, reason), { success: "Job alerts updated", error: "Couldn't change the job alerts" })}
      >
        <div>
          <label className={LABEL}>Alert emails</label>
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as JobAlertFrequency)} className={INPUT}>
            <option value="weekly">Weekly</option>
            <option value="daily">Daily (Pro only; weekly on Free)</option>
            <option value="off">Off</option>
          </select>
        </div>
      </ActionDialog>
    </div>
  );
}
