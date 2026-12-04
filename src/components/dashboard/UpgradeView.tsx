"use client";

import React from "react";
import Link from "next/link";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { planTier, type SubscriptionStatusResult } from "@/lib/api";
import { PERIOD_LABEL } from "@/lib/plans";
import { PlanCards } from "@/components/pricing/PlanCards";

// The dashboard's plans page: the Pro card as on /pricing (light), with the
// user's plan marked and switched in place, plus the lifetime deal on Free.
// Where they stand is one sentence under the heading.

function formatDate(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : null;
}

/**
 * Where they stand, as a sentence under the heading (no card): what's left on
 * Free, or their paid plan and when it renews, with the way to manage it.
 */
function planLine(status: SubscriptionStatusResult): React.ReactNode {
  const tier = planTier(status);
  if (tier === "free") {
    if (status.isExpired) return "Your plan has ended, and your resumes and profiles are still here. Pick a plan to carry on.";
    const left = status.free?.remaining ?? 0;
    const free = left > 0 ? `You're on Free, with ${left} free resume${left === 1 ? "" : "s"} left.` : "You're on Free, and you've used your free resumes.";
    return `${free} Pro adds every job match, a tailored resume and cover letter for each job, and daily alerts.`;
  }
  const name = tier === "pro" ? "Pro" : "Plus";
  const period = status.plan === "lifetime" ? "Lifetime" : status.plan ? PERIOD_LABEL[status.plan] : null;
  const end = formatDate(status.currentPeriodEnd);
  const when =
    status.planSource === "subscription" && end
      ? status.cancelAtPeriodEnd
        ? `, active until ${end}`
        : `, renewing on ${end}`
      : status.planSource === "lifetime"
        ? ", yours for life"
        : status.proGrantExpiresAt
          ? `, a gift from the gomoxie team until ${formatDate(status.proGrantExpiresAt)}`
          : ", a gift from the gomoxie team";
  return (
    <>
      You&apos;re on {name}
      {period ? ` ${period}` : ""}
      {when}.{" "}
      {tier === "plus" && "Pro adds every job match, cover letters and daily alerts. "}
      <Link href="/dashboard/settings#plan" className="font-semibold text-neutral-800 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800">
        Manage plan
      </Link>
    </>
  );
}

export function UpgradeView() {
  const { data: status, isLoading } = useSubscriptionStatus();

  if (isLoading || !status) {
    return (
      <div className="mx-auto w-full max-w-6xl px-8 pt-8 sm:px-14 lg:px-20">
        <div className="h-40 animate-pulse rounded-lg bg-neutral-100" />
      </div>
    );
  }

  const tier = planTier(status);
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-16 pt-8 sm:px-10 lg:px-14">
      <div className="text-center">
        <h2 className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">
          {status.isExpired
            ? "Pick up where you left off"
            : tier === "pro"
              ? "Your plan"
              : tier === "plus"
                ? "Go further with Pro"
                : "Choose your plan"}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-neutral-500">{planLine(status)}</p>
      </div>

      <div className="mt-10">
        {/* Signed in, Free needs no card: they already have it. Pro, and Lifetime for those on Free. */}
        <PlanCards theme="light" signedIn status={status} periodOnCards hideFree withLifetime={tier === "free"} />
      </div>
    </div>
  );
}
