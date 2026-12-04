"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ExternalLink, Plus, RefreshCw } from "lucide-react";
import {
  JOB_ATS,
  addJobSource,
  fetchJobSourceNow,
  getJobsOverview,
  listJobSources,
  setJobSourceActive,
  type AdminJobSource,
  type AdminJobSourceStatus,
  type JobAts,
} from "@/lib/admin-api";
import { useCan } from "@/components/admin/AdminShell";
import { Badge, Button, Card, DataTable, INPUT, Note, PageHeader, Pagination, StatCard, Tabs, Toggle, type Column } from "@/components/admin/ui";
import { errorText, formatNumber, formatRelative } from "@/lib/admin-format";

// Jobs: how many are open and where they come from, each employer board's
// health (last fetch, failures), how people use matching, whether job alert
// emails go out, and which jobs people save. A board can be added, fetched
// now, or switched off (its jobs close) and back on.

const PAGE_SIZE = 50;

const ATS_LABEL: Record<string, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  lever_eu: "Lever (EU)",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  usajobs: "USAJOBS",
  workday: "Workday",
};

/** Where a board's public page lives, to check it by hand. */
function boardUrl(s: AdminJobSource): string | null {
  switch (s.ats) {
    case "greenhouse":
      return `https://job-boards.greenhouse.io/${s.slug}`;
    case "lever":
      return `https://jobs.lever.co/${s.slug}`;
    case "lever_eu":
      return `https://jobs.eu.lever.co/${s.slug}`;
    case "ashby":
      return `https://jobs.ashbyhq.com/${s.slug}`;
    case "smartrecruiters":
      return `https://jobs.smartrecruiters.com/${s.slug}`;
    case "usajobs":
      return "https://www.usajobs.gov/";
    case "workday": {
      // "tenant.wd5/Site" → https://tenant.wd5.myworkdayjobs.com/Site
      const [host, site] = s.slug.split("/");
      return host && site ? `https://${host}.myworkdayjobs.com/${site}` : null;
    }
    default:
      return null;
  }
}

let languageNames: Intl.DisplayNames | null = null;
function languageName(code: string | null): string {
  if (!code) return "Unknown";
  try {
    languageNames ??= new Intl.DisplayNames(["en"], { type: "language" });
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

function Overview() {
  const { data, isPending, error, dataUpdatedAt } = useQuery({ queryKey: ["admin", "jobs", "overview"], queryFn: getJobsOverview, refetchInterval: 60_000 });
  if (isPending) return <div className="h-28 animate-pulse rounded-lg bg-neutral-100" />;
  if (error || !data) return <Note tone="warn">{errorText(error, "Couldn't load the jobs overview.")}</Note>;
  const { jobs, boards, usage, alertEmails } = data;
  // Alerts go out every day to someone once people use them; none for 2 days (as of this load) is worth a look.
  const alertsStale =
    usage.alerts.weekly + usage.alerts.daily > 0 && (!alertEmails.lastSentAt || dataUpdatedAt - new Date(alertEmails.lastSentAt).getTime() > 2 * 86_400_000);
  const embeddedPct = jobs.open ? Math.round((jobs.embedded / jobs.open) * 100) : 100;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open jobs" value={formatNumber(jobs.open)} hint={`+${formatNumber(jobs.newToday)} new, ${formatNumber(jobs.closedToday)} closed in 24h`} />
        <StatCard
          label="Ready for matching"
          value={`${embeddedPct}%`}
          tone={embeddedPct >= 95 ? "good" : embeddedPct >= 70 ? "warn" : "bad"}
          hint={`${formatNumber(jobs.open - jobs.embedded)} still to embed`}
        />
        <StatCard
          label="Boards"
          value={formatNumber(boards.total)}
          tone={boards.failing ? "warn" : "neutral"}
          hint={`${boards.failing} failing, ${boards.inactive} off · last fetch ${boards.lastSuccessAt ? formatRelative(boards.lastSuccessAt) : "never"}`}
        />
        <StatCard label="People matching" value={formatNumber(usage.matchingUsers)} hint={`${formatNumber(usage.matches)} matches stored`} />
        <StatCard label="Saved jobs" value={formatNumber(usage.savedJobs)} hint={`${formatNumber(usage.applied)} applied or further`} />
        <StatCard label="Cover letters" value={formatNumber(usage.coverLetters)} />
        <StatCard
          label="Job alerts"
          value={formatNumber((usage.alerts.weekly ?? 0) + (usage.alerts.daily ?? 0))}
          hint={`${usage.alerts.daily ?? 0} daily, ${usage.alerts.weekly ?? 0} weekly, ${usage.alerts.off ?? 0} off`}
        />
        <StatCard
          label="Alert emails (7 days)"
          value={formatNumber(alertEmails.sent)}
          tone={alertEmails.failed > 0 ? "bad" : alertsStale ? "warn" : "neutral"}
          hint={`${alertEmails.failed} failed · last sent ${alertEmails.lastSentAt ? formatRelative(alertEmails.lastSentAt) : "never"}`}
        />
      </div>
      {alertsStale && (
        <Note tone="warn">
          No job alert email has gone out in over 2 days, though people have alerts on. Check that the alerts job is running on the server and that email sending works
          (Notifications).
        </Note>
      )}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card title="Open jobs by source">
          <ul className="space-y-1.5 text-sm">
            {data.bySource.map((s) => (
              <li key={s.source} className="flex justify-between">
                <span className="text-neutral-700">{ATS_LABEL[s.source] ?? s.source}</span>
                <span className="font-semibold tabular-nums">{formatNumber(s.open)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Most saved jobs" description="What people go for: saves, and how many of them applied." padded={false}>
          {data.topSaved.length === 0 ? (
            <p className="px-5 py-4 text-sm text-neutral-500">No saved jobs yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {data.topSaved.map((j) => (
                <li key={j.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link href={`/jobs/${j.id}`} target="_blank" className="inline-flex max-w-full items-center gap-1 font-semibold text-neutral-900 hover:underline">
                      <span className="truncate">{j.title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    </Link>
                    <div className="truncate text-xs text-neutral-500">
                      {j.companyName}
                      {j.closed && <span className="ml-1.5 text-rose-600">· closed</span>}
                    </div>
                  </div>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="font-semibold">{formatNumber(j.saves)}</span>
                    <span className="ml-1 text-xs text-neutral-500">saved · {formatNumber(j.applied)} applied</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Open jobs by language" description="Matching only offers non-English jobs to people whose resume shows the language.">
          <ul className="space-y-1.5 text-sm">
            {data.byLanguage.slice(0, 8).map((l) => (
              <li key={l.language ?? "unknown"} className="flex justify-between">
                <span className="text-neutral-700">{languageName(l.language)}</span>
                <span className="font-semibold tabular-nums">{formatNumber(l.open)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/** Add an employer's board: the ATS, and the board's name in its URL. It's fetched straight away. */
function AddBoard({ onAdded }: { onAdded: (text: string, tone: "info" | "warn") => void }) {
  const [open, setOpen] = useState(false);
  const [ats, setAts] = useState<JobAts>("greenhouse");
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const add = useMutation({
    mutationFn: () => addJobSource({ ats, slug: slug.trim(), name: name.trim() }),
    onSuccess: (r) => {
      onAdded(
        r.ok
          ? `Added ${name.trim()}: ${formatNumber(r.inMarket)} jobs in our market, +${formatNumber(r.created)} new.`
          : `Added ${name.trim()}, but the first fetch failed: ${r.error}. Check the slug; the board is retried on the next run.`,
        r.ok ? "info" : "warn",
      );
      setSlug("");
      setName("");
      setOpen(false);
    },
    onError: (err) => onAdded(errorText(err), "warn"),
  });
  const example: Record<JobAts, string> = {
    greenhouse: "stripe (from job-boards.greenhouse.io/stripe)",
    lever: "netflix (from jobs.lever.co/netflix)",
    lever_eu: "company (from jobs.eu.lever.co/company)",
    ashby: "linear (from jobs.ashbyhq.com/linear)",
    smartrecruiters: "company (from jobs.smartrecruiters.com/company)",
    usajobs: "all",
    workday: "tenant.wd5/Site (from tenant.wd5.myworkdayjobs.com/Site)",
  };

  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" /> Add board
      </Button>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap items-end gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (slug.trim() && name.trim()) add.mutate();
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-semibold text-neutral-600">
        Source
        <select value={ats} onChange={(e) => setAts(e.target.value as JobAts)} className={`${INPUT} w-auto`}>
          {JOB_ATS.map((a) => (
            <option key={a} value={a}>
              {ATS_LABEL[a] ?? a}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-xs font-semibold text-neutral-600">
        Board slug
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={example[ats]} className={INPUT} required />
      </label>
      <label className="flex min-w-[160px] flex-1 flex-col gap-1 text-xs font-semibold text-neutral-600">
        Employer name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Stripe" className={INPUT} required />
      </label>
      <Button type="submit" variant="primary" size="sm" loading={add.isPending} disabled={!slug.trim() || !name.trim()}>
        Add and fetch
      </Button>
      <Button type="button" size="sm" onClick={() => setOpen(false)} disabled={add.isPending}>
        Cancel
      </Button>
    </form>
  );
}

function Sources() {
  const canWrite = useCan("settings:write");
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AdminJobSourceStatus>("all");
  const [ats, setAts] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [note, setNote] = useState<{ tone: "info" | "warn"; text: string } | null>(null);
  const query = { status, ats: ats || undefined, q: q.trim() || undefined, page, pageSize: PAGE_SIZE };
  const sources = useQuery({ queryKey: ["admin", "jobs", "sources", query], queryFn: () => listJobSources(query) });

  const refreshAll = () => queryClient.invalidateQueries({ queryKey: ["admin", "jobs"] });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setJobSourceActive(id, active),
    onSuccess: (r, v) => {
      setNote({ tone: "info", text: v.active ? "Turned on. It's fetched on the next run." : `Turned off${r.closed ? `; ${r.closed} jobs closed` : ""}.` });
      refreshAll();
    },
    onError: (err) => setNote({ tone: "warn", text: errorText(err) }),
  });
  const fetchNow = useMutation({
    mutationFn: (id: string) => fetchJobSourceNow(id),
    onSuccess: (r) => {
      setNote(
        r.ok
          ? { tone: "info", text: `Fetched: ${r.inMarket} jobs listed, +${r.created} new, ${r.updated} updated, ${r.closed} closed.` }
          : { tone: "warn", text: `Fetch failed: ${r.error}` },
      );
      refreshAll();
    },
    onError: (err) => setNote({ tone: "warn", text: errorText(err) }),
  });

  const columns: Column<AdminJobSource>[] = [
    {
      key: "name",
      header: "Board",
      cell: (s) => {
        const url = boardUrl(s);
        return (
          <div className="min-w-[180px]">
            <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
              {s.name}
              {url && (
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-neutral-400 hover:text-neutral-800" title="Open the public board">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            <div className="text-xs text-neutral-500">
              {ATS_LABEL[s.ats] ?? s.ats} · {s.slug}
            </div>
          </div>
        );
      },
    },
    { key: "open", header: "Open jobs", className: "text-right tabular-nums", cell: (s) => formatNumber(s.openJobs) },
    {
      key: "status",
      header: "Status",
      cell: (s) =>
        !s.active ? (
          <Badge tone="neutral">Off</Badge>
        ) : s.failCount > 0 ? (
          <span title={s.lastError ?? undefined}>
            <Badge tone="bad">
              Failing ({s.failCount})
            </Badge>
          </span>
        ) : s.lastSuccessAt ? (
          <Badge tone="good">OK</Badge>
        ) : (
          <Badge tone="info">Not fetched yet</Badge>
        ),
    },
    {
      key: "error",
      header: "Last error",
      cell: (s) => <span className="line-clamp-2 max-w-[280px] text-xs text-neutral-500">{s.failCount > 0 ? s.lastError : ""}</span>,
    },
    { key: "fetched", header: "Last success", cell: (s) => <span className="text-xs text-neutral-600">{s.lastSuccessAt ? formatRelative(s.lastSuccessAt) : "Never"}</span> },
    {
      key: "actions",
      header: "",
      cell: (s) =>
        canWrite ? (
          <div className="flex items-center justify-end gap-3">
            <Button size="sm" loading={fetchNow.isPending && fetchNow.variables === s.id} disabled={!s.active || fetchNow.isPending} onClick={() => fetchNow.mutate(s.id)}>
              <RefreshCw className="h-3.5 w-3.5" /> Fetch now
            </Button>
            <Toggle checked={s.active} disabled={toggle.isPending} onChange={(active) => toggle.mutate({ id: s.id, active })} label={s.active ? "Turn off" : "Turn on"} />
          </div>
        ) : null,
    },
  ];

  const byAts = sources.data?.byAts ?? [];
  return (
    <Card title="Boards" description="Every employer board we poll, failing ones first. Boards are fetched every few hours; one that keeps failing is switched off on its own." padded={false}>
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 px-4 py-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search boards"
          className={`${INPUT} max-w-xs`}
        />
        {canWrite && (
          <div className="ml-auto">
            <AddBoard
              onAdded={(text, tone) => {
                setNote({ text, tone });
                refreshAll();
              }}
            />
          </div>
        )}
        <select
          value={ats}
          onChange={(e) => {
            setAts(e.target.value);
            setPage(1);
          }}
          className={`${INPUT} w-auto`}
        >
          <option value="">All sources</option>
          {byAts.map((a) => (
            <option key={a.ats} value={a.ats}>
              {ATS_LABEL[a.ats] ?? a.ats} ({a.boards} boards, {formatNumber(a.openJobs)} jobs)
            </option>
          ))}
        </select>
      </div>
      <div className="px-4 pt-3">
        <Tabs
          tabs={[
            { id: "all", label: "All" },
            { id: "failing", label: "Failing" },
            { id: "inactive", label: "Off" },
            { id: "active", label: "On" },
          ]}
          active={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
        />
        {note && (
          <div className="mb-3">
            <Note tone={note.tone}>{note.text}</Note>
          </div>
        )}
      </div>
      <DataTable
        columns={columns}
        rows={sources.data?.items}
        rowKey={(s) => s.id}
        isLoading={sources.isPending}
        error={sources.error}
        onRetry={() => sources.refetch()}
        emptyTitle="No boards here"
      />
      {sources.data && (
        <div className="px-4 py-3">
          <Pagination page={sources.data.page} pageCount={sources.data.pageCount} total={sources.data.total} onChange={setPage} />
        </div>
      )}
    </Card>
  );
}

export default function AdminJobsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description="Open jobs, where they come from, and how people use matching."
        actions={
          <Link href="/jobs" target="_blank" className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
            View public jobs
          </Link>
        }
      />
      <Overview />
      <Sources />
    </div>
  );
}
