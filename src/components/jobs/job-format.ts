import type { EmploymentType, JobCategory, JobSummary, Seniority, TrackerStatus, WorkplaceType } from "@/lib/jobs-api";

export const WORKPLACE_LABEL: Record<WorkplaceType, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", unknown: "" };
export const EMPLOYMENT_LABEL: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  temporary: "Temporary",
};
export const SENIORITY_LABEL: Record<Seniority, string> = {
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
  lead: "Lead / staff",
  executive: "Director and above",
};
export const STATUS_LABEL: Record<TrackerStatus, string> = {
  saved: "Saved",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  rejected: "Rejected",
};
export const TRACKER_STATUSES: TrackerStatus[] = ["saved", "applied", "interviewing", "offer", "rejected"];

// The countries jobs are listed for (the backend's market), "EU" first for anywhere in Europe.
const MARKET = ["US", "CA", "GB", "IE", "DE", "FR", "NL", "ES", "PT", "IT", "BE", "LU", "AT", "CH", "SE", "DK", "NO", "FI", "IS", "PL", "CZ", "SK", "HU", "RO", "BG", "GR", "HR", "SI", "EE", "LV", "LT", "CY", "MT"];

let countryNames: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  if (code === "EU") return "Anywhere in Europe";
  if (code === "WW") return "Anywhere";
  try {
    countryNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return countryNames.of(code) ?? code;
  } catch {
    return code;
  }
}

// The biggest markets first, then the rest alphabetically.
const TOP_MARKETS = ["US", "GB", "CA", "DE", "FR"];
const rank = (code: string) => (TOP_MARKETS.includes(code) ? TOP_MARKETS.indexOf(code) : TOP_MARKETS.length);

export const MARKET_COUNTRIES: { code: string; name: string }[] = [
  { code: "EU", name: "Anywhere in Europe" },
  ...MARKET.map((code) => ({ code, name: countryName(code) })).sort((a, b) => rank(a.code) - rank(b.code) || a.name.localeCompare(b.name)),
];

/**
 * The visitor's country from their browser's languages ("en-US" → US), when
 * it's one we list jobs for; else null (they see every country).
 */
export function browserMarketCountry(): string | null {
  if (typeof navigator === "undefined") return null;
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const region = tag?.split("-")[1]?.toUpperCase();
    if (region && MARKET.includes(region)) return region;
  }
  return null;
}

/** The quick filters above the job list, in the order shown. */
export const CATEGORY_CHIPS: { key: JobCategory; label: string }[] = [
  { key: "healthcare", label: "Healthcare" },
  { key: "sales", label: "Sales" },
  { key: "admin", label: "Admin & office" },
  { key: "customer_service", label: "Customer service" },
  { key: "engineering", label: "Engineering & IT" },
  { key: "finance", label: "Finance" },
  { key: "marketing", label: "Marketing" },
  { key: "retail_hospitality", label: "Retail & hospitality" },
  { key: "trades_logistics", label: "Trades & logistics" },
  { key: "education", label: "Education" },
];

let languageNames: Intl.DisplayNames | null = null;
/** "German" for "de"; null for English or unknown (the default, not worth a label). */
export function languageLabel(code: string | null | undefined): string | null {
  if (!code || code === "en") return null;
  try {
    languageNames ??= new Intl.DisplayNames(["en"], { type: "language" });
    return languageNames.of(code) ?? null;
  } catch {
    return null;
  }
}

/** When the job went up: its posting date, else when we first saw it. */
export function postedDate(job: Pick<JobSummary, "postedAt" | "firstSeenAt">): Date {
  return new Date(job.postedAt ?? job.firstSeenAt);
}

/** "2h", "3d", "5w", "4mo" since posting. */
export function postedAgo(job: Pick<JobSummary, "postedAt" | "firstSeenAt">, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - postedDate(job).getTime()) / 60_000));
  if (minutes < 60) return minutes <= 1 ? "Just now" : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d ago`;
  const weeks = Math.round(days / 7);
  if (weeks < 9) return `${weeks}w ago`;
  return `${Math.round(days / 30)}mo ago`;
}

/** Posted in the last 3 days. */
export function isNewJob(job: Pick<JobSummary, "postedAt" | "firstSeenAt">, now = Date.now()): boolean {
  return now - postedDate(job).getTime() < 3 * 24 * 3600_000;
}

function money(amount: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: currency ?? "USD", maximumFractionDigits: 0, notation: amount >= 10000 ? "compact" : "standard" }).format(amount);
  } catch {
    return `${amount}`;
  }
}

/** "$150K - $160K a year", or null when the job states no pay. */
export function salaryText(job: Pick<JobSummary, "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryPeriod">): string | null {
  const { salaryMin: min, salaryMax: max, salaryCurrency: currency, salaryPeriod: period } = job;
  if (!min && !max) return null;
  const range = min && max && min !== max ? `${money(min, currency)} - ${money(max, currency)}` : money((min ?? max)!, currency);
  const per = period === "hour" ? " an hour" : period === "month" ? " a month" : period === "year" ? " a year" : "";
  return `${range}${per}`;
}

/** "Berlin, Germany · Paris +3" for tight spaces. */
export function shortLocation(text: string | null, keep = 2): string | null {
  if (!text) return null;
  const parts = text.split(" · ");
  return parts.length <= keep ? text : `${parts.slice(0, keep).join(" · ")} +${parts.length - keep}`;
}

/** Match score colors: strong / good / fair. */
export function scoreTone(score: number): { text: string; bg: string; border: string; ring: string } {
  if (score >= 75) return { text: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", ring: "stroke-emerald-500" };
  if (score >= 55) return { text: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200", ring: "stroke-amber-500" };
  return { text: "text-neutral-600", bg: "bg-neutral-100", border: "border-neutral-200", ring: "stroke-neutral-400" };
}

export function scoreLabel(score: number): string {
  return score >= 75 ? "Strong match" : score >= 55 ? "Good match" : "Fair match";
}

/** A posting as plain text for the tailor flow's job step: who, where, then the description. */
export function jobPostingText(job: { title: string; companyName: string; locationText: string | null; descriptionHtml: string }): string {
  const withBreaks = job.descriptionHtml.replace(/<\/(p|li|h[2-4]|tr)>|<br\s*\/?>/gi, "$&\n").replace(/<li>/gi, "<li>- ");
  const text =
    typeof DOMParser !== "undefined"
      ? (new DOMParser().parseFromString(withBreaks, "text/html").body.textContent ?? "")
      : withBreaks.replace(/<[^>]+>/g, "");
  const body = text.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  return `${job.title} at ${job.companyName}${job.locationText ? ` (${job.locationText})` : ""}\n\n${body}`.slice(0, 12000);
}
