// What someone came in to do. Quick links (/go/...), and every "sign up"
// button on the public pages, say where the visitor was headed; the intent is
// remembered in localStorage while they sign up or log in (including the
// round trip through Google), postAuthPath() sends them to the right page,
// and the dashboard finishes it (QuickLinkLauncher): opens a flow, saves a
// job, or starts checkout. No intent means the dashboard Home.

export type QuickIntent =
  | { kind: "create" }
  | { kind: "tailor" }
  | { kind: "improve" }
  | { kind: "template"; templateId: string }
  | { kind: "pro" }
  /** A plan picked on a public pricing card: straight to its checkout once signed in. */
  | { kind: "checkout"; tier: "plus" | "pro"; period: "weekly" | "monthly" | "quarterly" }
  | { kind: "lifetime" }
  /** A job they looked at signed out: open it once signed in, and save it if that's what they clicked. */
  | { kind: "job"; jobId: string; save?: boolean }
  /** A dashboard page they were heading to (their matches, the tracker...). */
  | { kind: "open"; path: string };

/** A path inside the dashboard, with an optional simple query (no protocol, no //, nothing odd). */
const DASHBOARD_PATH = /^\/dashboard(\/[a-z0-9-]+)*(\?[a-zA-Z0-9=&%._-]*)?$/;
const JOB_ID = /^[a-zA-Z0-9-]{1,64}$/;

const STORAGE_KEY = "quickLinkIntent";
/**
 * A link someone clicked but didn't finish signing up from shouldn't fire
 * later, on some other visit: an hour covers signing up (email code, Google).
 */
const MAX_AGE_MS = 60 * 60 * 1000;

/**
 * The intent behind a /go/... path, or null if it isn't one:
 * /go/create, /go/tailor, /go/improve, /go/template/<id>, /go/pro.
 */
export function parseQuickIntent(slug: string[]): QuickIntent | null {
  const [kind, arg, ...rest] = slug.map((s) => s.toLowerCase());
  if (rest.length) return null;
  if (kind === "template") return arg && /^[a-z0-9-]+$/.test(arg) ? { kind, templateId: arg } : null;
  if (arg) return null;
  if (kind === "create" || kind === "tailor" || kind === "improve" || kind === "pro") return { kind };
  return null;
}

/** What the visitor is about to do — said on the sign-up page while they're asked to make an account. */
export function describeQuickIntent(intent: QuickIntent): string {
  switch (intent.kind) {
    case "create":
      return "create your resume";
    case "tailor":
      return "tailor your resume to a job";
    case "improve":
      return "improve your resume";
    case "template":
      return "start your resume from this template";
    case "pro":
      return "upgrade to Pro";
    case "checkout":
      return `get ${intent.tier === "pro" ? "Pro" : "Plus"}`;
    case "lifetime":
      return "get Pro Lifetime";
    case "job":
      return intent.save ? "save this job and track it" : "see how you fit this job";
    case "open":
      if (intent.path.startsWith("/dashboard/jobs")) return "see the jobs that fit you";
      if (intent.path.startsWith("/dashboard/tracker")) return "track your applications";
      return "pick up where you left off";
  }
}

/** An intent read from outside (a URL, storage), or null if it isn't a valid one. */
export function validQuickIntent(value: unknown): QuickIntent | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  switch (v.kind) {
    case "create":
    case "tailor":
    case "improve":
    case "pro":
    case "lifetime":
      return { kind: v.kind };
    case "template":
      return typeof v.templateId === "string" && /^[a-z0-9-]+$/.test(v.templateId) ? { kind: "template", templateId: v.templateId } : null;
    case "checkout":
      return (v.tier === "pro" || v.tier === "plus") && (v.period === "weekly" || v.period === "monthly" || v.period === "quarterly")
        ? { kind: "checkout", tier: v.tier, period: v.period }
        : null;
    case "job":
      return typeof v.jobId === "string" && JOB_ID.test(v.jobId) ? { kind: "job", jobId: v.jobId, save: v.save === true } : null;
    case "open":
      return typeof v.path === "string" && DASHBOARD_PATH.test(v.path) ? { kind: "open", path: v.path } : null;
    default:
      return null;
  }
}

/**
 * A sign-up (or log-in) link that remembers what the visitor was about to do:
 * the auth page saves it on arrival, so it survives Google and email codes.
 */
export function authHref(intent: QuickIntent, page: "signup" | "login" = "signup"): string {
  return `/${page}?intent=${encodeURIComponent(JSON.stringify(intent))}`;
}

/** The intent in an auth page's ?intent=, if it's a valid one. */
export function intentFromSearch(search: string): QuickIntent | null {
  const raw = new URLSearchParams(search).get("intent");
  if (!raw) return null;
  try {
    return validQuickIntent(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Where the dashboard for a job opens: the Search tab with the job showing. */
export function dashboardJobPath(jobId: string): string {
  return `/dashboard/jobs?tab=search&job=${encodeURIComponent(jobId)}`;
}

/** The page to land on right after signing in or up, for what they came to do. */
export function postAuthPath(intent: QuickIntent | null = peekQuickIntent()): string {
  if (!intent) return "/dashboard";
  switch (intent.kind) {
    case "job":
      return dashboardJobPath(intent.jobId);
    case "open":
      return intent.path;
    case "create":
    case "tailor":
    case "improve":
    case "template":
      // The resume flows open over the Builder.
      return "/dashboard/builder";
    case "pro":
      return "/dashboard/upgrade";
    case "checkout":
    case "lifetime":
      // Checkout starts at once (QuickLinkLauncher); Home is what's under it.
      return "/dashboard";
  }
}

export function saveQuickIntent(intent: QuickIntent) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ intent, savedAt: Date.now() }));
  } catch {
    // Storage blocked (private mode): the link still lands them in the app, just without opening the service.
  }
}

/** The remembered intent, if there is one and it's still fresh. */
export function peekQuickIntent(): QuickIntent | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const { intent, savedAt } = JSON.parse(raw) as { intent: unknown; savedAt: number };
    if (typeof savedAt !== "number" || Date.now() - savedAt > MAX_AGE_MS) {
      clearQuickIntent();
      return null;
    }
    return validQuickIntent(intent);
  } catch {
    return null;
  }
}

export function clearQuickIntent() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Takes the remembered intent (so it opens only once). */
export function consumeQuickIntent(): QuickIntent | null {
  const intent = peekQuickIntent();
  clearQuickIntent();
  return intent;
}
