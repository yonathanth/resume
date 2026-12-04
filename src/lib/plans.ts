import type { BillingPeriod, CvFlowType, PaidTier, PricingCatalog } from "@/lib/api";

// Plan copy shared by the pricing page, the upgrade page and the paywalls.
// Numbers come from GET /api/v1/pricing (usePricing) — FALLBACK_PRICING only
// fills the first render, and matches the backend's defaults.

export const PERIODS: BillingPeriod[] = ["weekly", "monthly", "quarterly"];

export const PERIOD_LABEL: Record<BillingPeriod, string> = { weekly: "Weekly", monthly: "Monthly", quarterly: "3 months" };
/** "/ week" style suffix for a price. */
export const PERIOD_SUFFIX: Record<BillingPeriod, string> = { weekly: "/ week", monthly: "/ month", quarterly: "/ 3 months" };
/** "a week" style phrase for limits. */
export const PERIOD_PHRASE: Record<BillingPeriod | "lifetime", string> = {
  weekly: "a week",
  monthly: "a month",
  quarterly: "every 3 months",
  lifetime: "every month",
};

export const TIER_LABEL: Record<PaidTier, string> = { plus: "Plus", pro: "Pro" };

export const FALLBACK_PRICING: PricingCatalog = {
  currency: "USD",
  free: { generations: 1, unpaidCvCap: 0 },
  // Plus is retired: never offered (the backend reports it unavailable too).
  plans: {
    plus: {
      weekly: { price: 4, available: false },
      monthly: { price: 8, available: false },
      quarterly: { price: 12, available: false },
    },
    pro: {
      weekly: { price: 8, available: true },
      monthly: { price: 28, available: true },
      quarterly: { price: 48, available: true },
    },
  },
  plusLimits: {
    weekly: { create: 3, tailor: 10, improve: 6 },
    monthly: { create: 8, tailor: 30, improve: 20 },
    quarterly: { create: 25, tailor: 100, improve: 65 },
  },
  // Pro Lifetime (the backend's "plus_lifetime" product).
  lifetime: {
    price: 149,
    limits: { create: 50, tailor: 60, improve: 50 },
    offer: { available: false, listed: true, display: "seats", endsAt: null, soldOut: false, ended: false },
  },
  // Retired: never on sale.
  payPerCv: { cv_new: { price: 2.99, available: false }, cv_edit: { price: 1.99, available: false } },
};

/** How many top matches Free sees in full (the backend's FREE_FULL_MATCHES). */
export const FREE_FULL_MATCHES = 5;

/** How many jobs Free can save to the tracker (the backend's FREE_SAVED_JOBS). */
export const FREE_SAVED_JOBS = 10;

export function formatPrice(amount: number): string {
  return `$${amount.toFixed(2).replace(/\.00$/, "")}`;
}

/**
 * Weeks a billing period is counted as for the "/ week" price. A month is
 * counted as 4 weeks and 3 months as 12 (not 4.33 / 13), so the per-week
 * figure is never lower than what it really works out to — and prices are set
 * so it comes out whole (services/billing/plans.ts in the backend).
 */
export const PERIOD_WEEKS: Record<BillingPeriod, number> = { weekly: 1, monthly: 4, quarterly: 12 };

/** "$2" — the weekly price every plan is shown at (the weekly plan's own price included). */
export function weeklyPrice(price: number, period: BillingPeriod): string {
  return formatPrice(price / PERIOD_WEEKS[period]);
}

const BILLED_EVERY: Record<BillingPeriod, string> = { weekly: "weekly", monthly: "monthly", quarterly: "every 3 months" };

/** "Billed $8 monthly" — what's actually charged, under a weekly price. */
export function billedAs(price: number, period: BillingPeriod): string {
  return `Billed ${formatPrice(price)} ${BILLED_EVERY[period]}`;
}

/** The cheapest way in to a plan — "from $4 / week". */
export function fromPrice(pricing: PricingCatalog, tier: PaidTier): { price: string; suffix: string } {
  return { price: formatPrice(pricing.plans[tier].weekly.price), suffix: PERIOD_SUFFIX.weekly };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "30 tailorings, 20 enhancements and 8 new resumes" */
export function describeLimits(limits: Record<CvFlowType, number>): string {
  return `${plural(limits.tailor, "tailoring", "tailorings")}, ${plural(limits.improve, "enhancement", "enhancements")} and ${plural(limits.create, "new resume", "new resumes")}`;
}

/** What Pro gives, everywhere it's listed (plan cards, lifetime, paywalls). */
export const PRO_FEATURES = [
  "Every job match, scored and explained",
  "Full fit analysis: strengths, gaps, missing keywords",
  "A tailored resume for every job",
  "Cover letters written for each job",
  "Daily job alerts",
  "Unlimited saved jobs and application tracker",
  "Career profiles and AI polish",
];

/** Feature bullets for a plan card, from the live numbers. */
export function planFeatures(pricing: PricingCatalog, tier: "free" | PaidTier, period: BillingPeriod): string[] {
  if (tier === "free") {
    const n = pricing.free.generations;
    return [
      "Browse every job and apply",
      `Your top ${FREE_FULL_MATCHES} matches with how you fit`,
      "Weekly job alerts",
      `${n === 1 ? "1 free AI resume" : `${n} free AI resumes`} of each kind: new, tailored, improved`,
      "1 free cover letter",
      "Every template and the full editor",
    ];
  }
  if (tier === "plus") {
    const l = pricing.plusLimits[period];
    return [
      `${plural(l.tailor, "tailoring", "tailorings")} ${PERIOD_PHRASE[period]}`,
      `${plural(l.improve, "enhancement", "enhancements")} ${PERIOD_PHRASE[period]}`,
      `${plural(l.create, "new resume", "new resumes")} ${PERIOD_PHRASE[period]}`,
      "Career profiles",
      "Download every resume",
    ];
  }
  return PRO_FEATURES;
}

/** Whole days, hours, minutes and seconds left until `endsAt` (all 0 once it's passed). */
export function timeLeft(endsAt: string, now: number): { days: number; hours: number; minutes: number; seconds: number; over: boolean } {
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    over: ms === 0,
  };
}
