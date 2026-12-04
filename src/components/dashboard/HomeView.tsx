"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  FilePenLine,
  FilePlus,
  LayoutTemplate,
  Lock,
  Mail,
  PenLine,
  SlidersHorizontal,
  SquareKanban,
  Target,
  User,
  Wand2,
} from "lucide-react";
import { useCoverLetterTool } from "@/components/jobs/CoverLetterTool";
import { useMe } from "@/hooks/use-auth";
import { useJobMatches, useJobPreferences, useSavedJobs } from "@/hooks/use-jobs";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { isPaidPlan } from "@/lib/api";
import { BUILDER_PATH } from "@/lib/flow-url";
import { ICON_TONES } from "./create-flow/OptionCard";
import { ACTION_CARD_COLORS, CARD_HOVER, CARD_SHADOW } from "./action-cards";
import { useDashboard } from "./DashboardContext";

// The dashboard's front page (/dashboard): jobs first (your matches, the
// tracker) and the Builder, then the resume tools. (Your resumes live on the
// Builder.) Built
// from the Builder's pieces (action-cards, ICON_TONES) so the two pages look
// like one app: large soft-washed cards, one clear action each. Where general
// "get started" buttons land after sign-up (lib/quick-links postAuthPath).

type Colors = { card: string; arrow: string };

/** A big action card, the Builder's shape: icon tile, title and line, round arrow. */
function ActionCard({
  title,
  description,
  icon: Icon,
  tone,
  colors,
  href,
  onClick,
  badge,
  size = "md",
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone: string;
  colors: Colors;
  href?: string;
  onClick?: () => void;
  badge?: string;
  size?: "md" | "lg";
}) {
  const lg = size === "lg";
  const className = `group flex h-full w-full items-center text-left rounded-lg border cursor-pointer ${lg ? "gap-5 p-6 sm:p-7" : "gap-4 p-5"} ${colors.card} ${CARD_SHADOW} ${CARD_HOVER}`;
  const body = (
    <>
      <span className={`${lg ? "h-14 w-14" : "h-12 w-12"} flex shrink-0 items-center justify-center rounded-xl border bg-gradient-to-b ${tone}`}>
        <Icon className={lg ? "h-6 w-6" : "h-[22px] w-[22px]"} strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-2 font-semibold tracking-tight text-neutral-950 ${lg ? "text-base sm:text-lg" : "text-base"}`}>
          {title}
          {badge && <span className="rounded bg-neutral-950 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-white">{badge}</span>}
        </span>
        <span className="mt-0.5 block text-[13px] text-neutral-600 sm:text-sm">{description}</span>
      </span>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${colors.arrow}`}>
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-px" />
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  );
}

/** A section heading in the Builder's quiet style, with an optional link on the right. */
function SectionHeader({ title, count, link }: { title: string; count?: number; link?: { label: string; href: string } }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="whitespace-nowrap text-sm font-semibold text-neutral-600">{title}</h2>
        {count !== undefined && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-500">{count}</span>}
      </div>
      {link && (
        <Link href={link.href} className="group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-neutral-500 transition-colors hover:text-accent-strong">
          {link.label}
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

function scoreClass(score: number) {
  return score >= 75 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : score >= 55 ? "border-amber-200 bg-amber-50 text-amber-700" : "border-neutral-200 bg-neutral-50 text-neutral-600";
}

/** Your top matches as clean rows, or the one step to get some. */
function TopMatches() {
  const prefs = useJobPreferences();
  const matches = useJobMatches(1, 5);
  const needsProfile = prefs.data?.matches.status === "needs_profile";
  const items = matches.data?.items ?? [];
  const loading = prefs.isPending || (matches.isPending && !needsProfile);

  return (
    <section className="mb-14">
      <SectionHeader title="Your top matches" count={needsProfile ? undefined : matches.data?.total} link={needsProfile ? undefined : { label: "See all", href: "/dashboard/jobs" }} />
      {loading ? (
        <div className={`overflow-hidden rounded-lg border border-neutral-200 bg-white ${CARD_SHADOW}`}>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-neutral-100 px-5 py-4 last:border-b-0">
              <div className="h-10 w-10 rounded-lg bg-neutral-100 animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/2 rounded bg-neutral-100 animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-neutral-100 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : needsProfile ? (
        <ActionCard
          title="Set up job matching"
          description="Add your resume or the roles you want, and we'll rank open jobs by how well you fit."
          icon={SlidersHorizontal}
          tone={ICON_TONES.accent}
          colors={{ card: ACTION_CARD_COLORS.create, arrow: "bg-accent text-white shadow-[0_4px_10px_-4px_rgba(249,115,22,0.6)] group-hover:bg-accent-strong" }}
          href="/dashboard/jobs?preferences=1"
        />
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200/80 bg-neutral-50 px-6 py-10 text-center">
          <p className="text-sm font-bold text-neutral-950">No matches yet</p>
          <p className="mt-1 text-[13px] text-neutral-500">We&apos;re still looking. Check back soon, or search every open job.</p>
        </div>
      ) : (
        <ul className={`overflow-hidden rounded-lg border border-neutral-200 bg-white ${CARD_SHADOW}`}>
          {items.map(({ job, score, locked }) => (
            <li key={job.id} className="border-b border-neutral-100 last:border-b-0">
              <Link href={`/dashboard/jobs?job=${encodeURIComponent(job.id)}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-neutral-50/80">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-sm font-bold text-white">{job.companyName.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-neutral-950 transition-colors group-hover:text-accent-strong">{job.title}</span>
                  <span className="block truncate text-[13px] text-neutral-500">
                    {job.companyName}
                    {job.locationText ? ` · ${job.locationText}` : ""}
                  </span>
                </span>
                {locked || score === null ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[11.5px] font-semibold text-neutral-500">
                    <Lock className="h-3 w-3" /> Pro
                  </span>
                ) : (
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[12px] font-bold tabular-nums ${scoreClass(score)}`}>{score}% match</span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-neutral-300 transition-all group-hover:translate-x-0.5 group-hover:text-neutral-600" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HomeView() {
  const { data: me } = useMe();
  const { data: subscription } = useSubscriptionStatus();
  const isPro = isPaidPlan(subscription);
  const saved = useSavedJobs();
  const { handleNewResume, openFlow } = useDashboard();
  const coverLetter = useCoverLetterTool();
  const name = me?.firstName?.trim() || me?.fullName?.trim().split(/\s+/)[0] || "";

  const counts = saved.data?.counts;
  const inProgress = counts ? counts.applied + counts.interviewing + counts.offer : 0;
  const trackerLine = !saved.data
    ? "Every job you save, from saved to offer"
    : saved.data.total === 0
      ? "Save jobs you like and track each one"
      : `${saved.data.total} saved · ${inProgress} in progress`;

  return (
    <div className="mx-auto w-full max-w-7xl px-8 pb-10 pt-6 sm:px-14 sm:pb-14 sm:pt-8 lg:px-20 lg:pb-16 lg:pt-8">
      <p className="mb-6 text-[15px] text-neutral-500">
        {name ? <span className="font-semibold text-neutral-900">Hi {name}. </span> : null}
        Here&apos;s what&apos;s new for your job search.
      </p>

      {/* Matches lead (as Create does on the Builder); the tracker and the Builder sit beside it. */}
      <div className="mb-14 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ActionCard
          size="lg"
          title="Your job matches"
          description="Open jobs ranked by how well you fit, with why"
          icon={Target}
          tone={ICON_TONES.accent}
          colors={{ card: ACTION_CARD_COLORS.create, arrow: "bg-accent text-white shadow-[0_4px_10px_-4px_rgba(249,115,22,0.6)] group-hover:bg-accent-strong" }}
          href="/dashboard/jobs"
        />
        <div className="flex flex-col gap-4">
          <ActionCard title="Application tracker" description={trackerLine} icon={SquareKanban} tone={ICON_TONES.emerald} colors={ACTION_CARD_COLORS.track} href="/dashboard/tracker" />
          <ActionCard title="Resume builder" description="Your resumes, and new ones in minutes" icon={FilePenLine} tone={ICON_TONES.violet} colors={ACTION_CARD_COLORS.improve} href={BUILDER_PATH} />
        </div>
      </div>

      <TopMatches />

      {/* RESUME TOOLS: six, three to a row. */}
      <section className="mb-14">
        <SectionHeader title="Resume and cover letter tools" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ActionCard
            title="Build a resume with AI"
            description="From an old resume, your story or a profile"
            icon={FilePlus}
            tone={ICON_TONES.accent}
            colors={{ card: ACTION_CARD_COLORS.create, arrow: "bg-accent text-white shadow-[0_4px_10px_-4px_rgba(249,115,22,0.6)] group-hover:bg-accent-strong" }}
            onClick={handleNewResume}
          />
          <ActionCard title="Improve a resume" description="Strengthen one you already have" icon={PenLine} tone={ICON_TONES.violet} colors={ACTION_CARD_COLORS.improve} onClick={() => openFlow("improve")} />
          <ActionCard title="Tailor to a job" description="Match your resume to a job posting" icon={Wand2} tone={ICON_TONES.sky} colors={ACTION_CARD_COLORS.tailor} onClick={() => openFlow("tailor")} />
          <ActionCard
            title="Write a cover letter"
            description="For any job, from your resume"
            icon={Mail}
            tone={ICON_TONES.emerald}
            colors={ACTION_CARD_COLORS.track}
            onClick={coverLetter.open}
            badge={isPro ? undefined : subscription?.freeCoverLetterLeft ? "1 free" : "Pro"}
          />
          <ActionCard title="Templates" description="Every layout, ready to use" icon={LayoutTemplate} tone={ICON_TONES.neutral} colors={ACTION_CARD_COLORS.plain} href="/dashboard/templates" />
          <ActionCard title="Career profiles" description="Your history, one profile per role" icon={User} tone={ICON_TONES.neutral} colors={ACTION_CARD_COLORS.plain} href="/dashboard/career-profiles" badge={isPro ? undefined : "Pro"} />
        </div>
      </section>

      {coverLetter.node}
    </div>
  );
}
