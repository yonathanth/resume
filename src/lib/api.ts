import type { PolishTarget, ScoreJobRequirements } from "@/lib/cv-score/engine";
// In production, the API is proxied through /api/v1 so cookies work (same-site).
// Locally, NEXT_PUBLIC_API_URL points to the backend (set in .env.local; site.ts falls back to https://api.gomoxie.app).
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

// The session is the httpOnly refresh cookie (30 days, renewed on every
// refresh). The short-lived access token lives only in memory, never in
// storage a script could read later; each tab gets its own from the cookie
// on load. localStorage only holds a non-secret "signed in" hint, so pages can
// tell synchronously that a session probably exists, and so signing out in one
// tab signs out the others.
const SESSION_HINT_KEY = "resumate_session";
const LEGACY_TOKEN_KEY = "resumate_access_token";

let accessToken: string | null = null;

function readHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function writeHint(on: boolean): void {
  try {
    if (on) localStorage.setItem(SESSION_HINT_KEY, "1");
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Storage blocked (private mode): the in-memory token still works.
  }
}

if (typeof window !== "undefined") {
  // Tokens stored by earlier versions: drop them, but remember the session.
  try {
    if (localStorage.getItem(LEGACY_TOKEN_KEY)) {
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      writeHint(true);
    }
  } catch {
    // ignore
  }
  // Signed out in another tab: forget this tab's token too.
  window.addEventListener("storage", (event) => {
    if (event.key === SESSION_HINT_KEY && event.newValue === null) accessToken = null;
  });
}

export function getAccessToken(): string | null {
  return accessToken;
}

/** True when this browser probably has a session (a token, or a refresh cookie to get one). */
export function hasSession(): boolean {
  if (typeof window === "undefined") return false;
  return accessToken !== null || readHint();
}

export function setAccessToken(token: string): void {
  accessToken = token;
  writeHint(true);
}

export function clearAccessToken(): void {
  accessToken = null;
  writeHint(false);
}

/** Seconds until the token's exp claim, or 0 if it can't be read. */
function secondsLeft(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" ? payload.exp - Date.now() / 1000 : 0;
  } catch {
    return 0;
  }
}

// Refresh this long before the access token expires, so requests don't
// bounce off a 401 first.
const EXPIRY_MARGIN_SECONDS = 60;

export interface ApiUser {
  id: string;
  email: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  /** A catalog title or the user's own wording. */
  occupationTitle: string | null;
  /** Set only when occupationTitle matches the catalog. */
  occupationId: string | null;
  /** Every profession they gave (up to 5), main one first; occupationTitle is the first. */
  professions: string[];
  onboardingCompleted: boolean;
  /** Onboarding answers (null until given). */
  signupIntent: SignupIntent | null;
  careerStage: CareerStage | null;
  acquisitionSource: AcquisitionSource | null;
  acquisitionDetail: string | null;
  /** "try" when they signed up in the middle of a /try flow. */
  signupSurface: "dashboard" | "try" | null;
  /** What happens to a matching career profile when a new resume is made. */
  profileAutoSync: ProfileAutoSync;
  /** False for a Google-only account (it can set a first password). */
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: string;
}

export type ProfileAutoSync = "ask" | "always" | "never";
/** What they came to do: find jobs that fit them, or one of the resume flows. */
export type SignupIntent = "jobs" | "create" | "tailor" | "improve";
export type CareerStage = "student" | "entry" | "mid" | "senior" | "career_change";
/** "telegram" is no longer offered, but answers already saved keep it. */
export type AcquisitionSource = "search" | "social" | "linkedin" | "reddit" | "telegram" | "friend" | "school" | "ad" | "other";

export interface AuthResponse {
  user: ApiUser;
  accessToken: string;
}

export class ApiError extends Error {
  code: string;
  status: number;
  /** Extra fields the error envelope carried beyond code/message (e.g. existingProfileId). */
  details: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const REFRESH_PATH = "/api/v1/auth/refresh";

// Endpoints that work without a session: never refresh before calling them
// (a stale hint would only add a wasted round trip to sign-in).
const SESSIONLESS_PATHS = new Set([
  "/api/v1/auth/register",
  "/api/v1/auth/verify-email",
  "/api/v1/auth/resend-verification",
  "/api/v1/auth/login",
  "/api/v1/auth/google",
  REFRESH_PATH,
  "/api/v1/auth/forgot-password",
  "/api/v1/auth/reset-password",
  "/api/v1/auth/logout",
  "/api/v1/admin/auth/login",
  "/api/v1/platform/status",
  "/api/v1/pricing",
  "/api/v1/notifications/unsubscribe",
  "/api/v1/events/anonymous",
]);

/**
 * "signed_out": the server refused the session (expired, revoked, suspended).
 * "offline": the network or server failed — the session may be fine, so
 * nothing is cleared and nobody is sent to the sign-in page.
 */
export type RefreshResult = { status: "ok"; token: string } | { status: "signed_out" } | { status: "offline" };

// Dedupes concurrent refreshes so parallel requests share one /auth/refresh call.
let refreshPromise: Promise<RefreshResult> | null = null;

function requestRefresh(): Promise<RefreshResult> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_URL}${REFRESH_PATH}`, {
      method: "POST",
      credentials: "include",
    })
      .then(async (res): Promise<RefreshResult> => {
        if (res.status === 401 || res.status === 403) {
          clearAccessToken();
          return { status: "signed_out" };
        }
        if (!res.ok) return { status: "offline" };
        const body = await res.json().catch(() => null);
        const newToken = body?.data?.accessToken as string | undefined;
        if (!newToken) return { status: "offline" };
        setAccessToken(newToken);
        return { status: "ok", token: newToken };
      })
      .catch((): RefreshResult => ({ status: "offline" }))
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/** Restores the session from the refresh cookie (page load, sign-in pages). */
export function restoreSession(): Promise<RefreshResult> {
  return requestRefresh();
}

// Exchanges the httpOnly refresh cookie for a fresh access token (kept in
// memory on success). Resolves null when there's no usable session.
export async function refreshAccessToken(): Promise<string | null> {
  const result = await requestRefresh();
  return result.status === "ok" ? result.token : null;
}

/** A token good for at least another minute — refreshed first when needed. */
async function currentToken(path: string): Promise<string | null> {
  if (accessToken && secondsLeft(accessToken) > EXPIRY_MARGIN_SECONDS) return accessToken;
  if (SESSIONLESS_PATHS.has(path) || (!accessToken && !readHint())) return accessToken;
  const result = await requestRefresh();
  // Offline: try with what we have; the request itself will say what's wrong.
  return result.status === "ok" ? result.token : accessToken;
}

function goToSignIn(error?: string) {
  if (typeof window === "undefined") return;
  const admin = window.location.pathname.startsWith("/admin");
  const target = admin ? "/admin/login" : "/login";
  if (window.location.pathname.startsWith(target)) return;
  window.location.href = error ? `${target}?error=${error}` : target;
}

/** fetch with the access token, refreshing and retrying once on a 401. For non-JSON responses (PDFs). */
export async function authedFetch(path: string, init: RequestInit = {}, isRetry = false): Promise<Response> {
  const token = await currentToken(path);
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: "include" });
  if (res.status === 401 && token && !isRetry) {
    const result = await requestRefresh();
    if (result.status === "ok") return authedFetch(path, init, true);
    if (result.status === "signed_out") goToSignIn();
  }
  return res;
}

// A database hiccup (the server waking up, a dropped connection) usually clears
// in a few seconds. Requests the server marks safe to repeat get a couple of
// quiet retries inside whatever loading state is already showing, so people
// only hear about it when it lasts.
const RETRY_DELAYS_MS = [1500, 3500];
const SAFE_METHODS = new Set(["GET", "HEAD"]);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(err: unknown, method: string): boolean {
  if (err instanceof ApiError) return err.code === "SERVICE_UNAVAILABLE" && err.details.retryable === true;
  // fetch() itself failed (offline, server unreachable): only a read is safe to repeat.
  return err instanceof TypeError && SAFE_METHODS.has(method);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  for (let attempt = 0; ; attempt++) {
    try {
      return await apiFetchOnce<T>(path, options);
    } catch (err) {
      const signal = options.signal;
      if (attempt >= RETRY_DELAYS_MS.length || signal?.aborted || !isRetryable(err, method)) throw err;
      await wait(RETRY_DELAYS_MS[attempt]);
      if (signal?.aborted) throw err;
    }
  }
}

async function apiFetchOnce<T>(path: string, options: RequestInit = {}, isRetry = false): Promise<T> {
  const token = await currentToken(path);
  const headers = new Headers(options.headers);
  // FormData (file uploads) must keep the browser-generated multipart
  // boundary — never force JSON headers onto it. And a bodyless request
  // (e.g. DELETE) must not claim a JSON content-type at all — Fastify
  // rejects "Content-Type: application/json" paired with an empty body.
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  // Tokens are refreshed ahead of expiry, but one can still be refused (the
  // laptop slept, the session was revoked). Refresh and retry once; only a
  // session the server actually refused sends the user to sign in.
  if (res.status === 401 && token && !isRetry && !SESSIONLESS_PATHS.has(path)) {
    const result = await requestRefresh();
    if (result.status === "ok") {
      return apiFetchOnce<T>(path, options, true);
    }
    if (result.status === "signed_out") goToSignIn();
  }

  const body = await res.json().catch(() => null);

  if (!res.ok || body?.error) {
    // Fastify's own error replies put a string in `error`; only our envelope is an object.
    const envelope = body?.error && typeof body.error === "object" ? body.error : {};
    const { code = "UNKNOWN_ERROR", message = "Something went wrong on our side. Please try again in a moment.", ...details } = envelope;
    // A suspended account is refused on every request — end the local
    // session and explain why on the sign-in page.
    if (code === "ACCOUNT_SUSPENDED" && token) {
      clearAccessToken();
      goToSignIn("ACCOUNT_SUSPENDED");
    }
    throw new ApiError(res.status, code, message, details);
  }

  return body.data as T;
}

// Password reset by email link — nobody, admins included, ever sees a password.
export function forgotPassword(email: string) {
  return apiFetch<{ sent: boolean }>("/api/v1/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string) {
  return apiFetch<{ success: boolean }>("/api/v1/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

// ---- Platform status (public): maintenance banner, sign-up availability

export interface PlatformStatus {
  registrationEnabled: boolean;
  aiGenerationPaused: boolean;
  banner: { message: string; tone: "info" | "warning" } | null;
}

export function getPlatformStatus() {
  return apiFetch<PlatformStatus>("/api/v1/platform/status");
}

// ---- In-app notifications

export interface ApiNotification {
  id: string;
  title: string;
  body: string;
  actionUrl: string | null;
  createdAt: string;
  readAt: string | null;
}

export function listNotifications() {
  return apiFetch<{ unreadCount: number; items: ApiNotification[] }>("/api/v1/notifications");
}

export function markNotificationRead(id: string) {
  return apiFetch<{ updated: number }>(`/api/v1/notifications/${encodeURIComponent(id)}/read`, { method: "POST" });
}

export function markAllNotificationsRead() {
  return apiFetch<{ updated: number }>("/api/v1/notifications/read-all", { method: "POST" });
}

export function dismissNotification(id: string) {
  return apiFetch<{ updated: number }>(`/api/v1/notifications/${encodeURIComponent(id)}/dismiss`, { method: "POST" });
}

export interface NotificationPreferences {
  emailAnnouncements: boolean;
  push: { available: boolean; publicKey: string | null; subscribedDevices: number };
}

export function getNotificationPreferences() {
  return apiFetch<NotificationPreferences>("/api/v1/notifications/preferences");
}

export function updateNotificationPreferences(input: { emailAnnouncements: boolean }) {
  return apiFetch<{ emailAnnouncements: boolean }>("/api/v1/notifications/preferences", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function savePushSubscription(subscription: PushSubscriptionJSON) {
  return apiFetch<{ subscribed: boolean }>("/api/v1/notifications/push/subscribe", {
    method: "POST",
    body: JSON.stringify(subscription),
  });
}

export function removePushSubscription(endpoint: string) {
  return apiFetch<{ subscribed: boolean }>("/api/v1/notifications/push/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ endpoint }),
  });
}

/** The one-click link from announcement emails (works signed out). */
/** `list`: which emails — announcements, or job alerts (the link in job alert emails). */
export function unsubscribeFromAnnouncements(u: string, t: string, list: "announcements" | "jobs" = "announcements") {
  return apiFetch<{ unsubscribed: boolean }>("/api/v1/notifications/unsubscribe", {
    method: "POST",
    body: JSON.stringify({ u, t, list }),
  });
}

// Sign-up starts no session: the user confirms their email first, and the
// confirmation link signs them in (see verifyEmail).
export interface RegisterResponse {
  verificationRequired: true;
  email: string;
}

export function register(email: string, password: string) {
  return apiFetch<RegisterResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

/** The 6-digit code from the confirmation email: confirms the address and signs in. */
export function verifyEmailCode(email: string, code: string) {
  return apiFetch<AuthResponse>("/api/v1/auth/verify-code", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

// Links from emails sent before codes (the /verify-email page).
export function verifyEmail(token: string) {
  return apiFetch<AuthResponse>("/api/v1/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

// The backend allows one confirmation email per address per minute (sign-up
// counts as the first).
export const RESEND_COOLDOWN_SECONDS = 60;

/** Seconds to wait from a rate-limited resend error, else null. */
export function resendRetryAfter(err: unknown): number | null {
  if (!(err instanceof ApiError) || err.code !== "RATE_LIMITED") return null;
  const seconds = Number(err.details.retryAfterSeconds);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : RESEND_COOLDOWN_SECONDS;
}

export function resendVerification(email: string) {
  return apiFetch<{ sent: boolean }>("/api/v1/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function login(email: string, password: string) {
  return apiFetch<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

// Redirect-based Google sign-in: a full-page navigation to the backend, which
// bounces through Google and lands back on /auth/google with a refresh cookie.
export function googleSignInUrl() {
  return `${API_URL}/api/v1/auth/google/start`;
}

export function googleAuth(idToken: string) {
  return apiFetch<AuthResponse>("/api/v1/auth/google", {
    method: "POST",
    body: JSON.stringify({ idToken }),
  });
}

// The current user's real profile — the source of truth for the settings
// page (never hardcode a display name/email).
export function getMe() {
  return apiFetch<ApiUser>("/api/v1/auth/me");
}

// The email isn't here: it changes only through startEmailChange, which
// proves the new address with a code.
export interface UpdateMeInput {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  /** "" clears it. */
  phone?: string;
  occupationTitle?: string;
  /** Replaces the whole list (main first); occupationTitle follows its first entry. */
  professions?: string[];
  completeOnboarding?: true;
  profileAutoSync?: ProfileAutoSync;
  signupIntent?: SignupIntent | null;
  careerStage?: CareerStage | null;
  acquisitionSource?: AcquisitionSource | null;
  acquisitionDetail?: string | null;
  signupSurface?: "dashboard" | "try";
  /** First-touch attribution; the server keeps only the first one it gets. */
  signupAttribution?: Record<string, string>;
}

export function updateMe(input: UpdateMeInput) {
  return apiFetch<ApiUser>("/api/v1/auth/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

/**
 * A first resume from someone who hasn't finished onboarding (a /try sign-up, or
 * an upload during onboarding): the server fills their empty account details
 * from it and finishes onboarding once name and profession are there.
 */
export function completeOnboardingFromCv(input: {
  cvDocumentId: string;
  flow: SignupIntent;
  surface: "try" | "dashboard";
  signupAttribution?: Record<string, string>;
}) {
  return apiFetch<ApiUser>("/api/v1/auth/me/onboarding/from-cv", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// ---- First-run state, feedback and analytics (backend: routes/activation.routes.ts) ----

/** cv_rating: they rated (completed). cv_rating_exit / cv_rating_download: asked at that moment. */
export type PromptKey = "checklist" | "tour_offer" | "cv_rating" | "cv_rating_exit" | "cv_rating_download";
export type RatingTrigger = "editor_exit" | "download";
export interface PromptState {
  shownAt: string | null;
  dismissedAt: string | null;
  completedAt: string | null;
}

export interface Activation {
  steps: { firstCv: boolean; pdfDownloaded: boolean; careerProfile: boolean; tailoredCv: boolean };
  /** Career profiles are Pro: without them the checklist's last step is a tailored resume. */
  canUseCareerProfiles: boolean;
  prompts: Record<PromptKey, PromptState | null>;
}

export function getActivation() {
  return apiFetch<Activation>("/api/v1/me/activation");
}

export function updatePrompt(key: PromptKey, action: "shown" | "dismissed" | "completed") {
  return apiFetch<PromptState & { key: PromptKey }>(`/api/v1/me/prompts/${key}`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

export type AiDraftReason = "wrong_details" | "too_generic" | "missing_experience" | "bad_wording" | "too_long" | "other";

export type FeedbackInput =
  | { kind: "cv_rating"; rating: 1 | 2 | 3 | 4 | 5; comment?: string; cvDocumentId?: string; trigger?: RatingTrigger }
  | {
      kind: "ai_draft";
      rating: 1 | -1;
      reason?: AiDraftReason;
      comment?: string;
      cvDocumentId: string;
      flowType?: CvFlowType;
    };

export function sendFeedback(input: FeedbackInput) {
  return apiFetch<{ id: string }>("/api/v1/feedback", { method: "POST", body: JSON.stringify(input) });
}

export function sendClientEvent(name: string, props: object, anonymousId?: string) {
  return apiFetch<{ recorded: boolean }>("/api/v1/events", {
    method: "POST",
    body: JSON.stringify({ name, props, anonymousId }),
  });
}

export function sendAnonymousEvent(name: string, props: object, anonymousId: string) {
  return apiFetch<{ recorded: boolean }>("/api/v1/events/anonymous", {
    method: "POST",
    body: JSON.stringify({ name, props, anonymousId }),
  });
}

export interface OccupationSuggestion {
  id: string;
  title: string;
  category: string;
}

// Typeahead over the curated occupation catalog (onboarding, Account settings).
export function searchOccupations(q: string, limit = 8) {
  return apiFetch<OccupationSuggestion[]>(`/api/v1/occupations?q=${encodeURIComponent(q)}&limit=${limit}`);
}

// Changes the password, or sets a first one on a Google-only account (omit
// currentPassword). Signs out every other device; this one stays signed in.
// Changing the account email: a code goes to the new address, and only that
// code (confirmEmailChange) moves the account to it. The password is needed
// when the account has one.
export function startEmailChange(input: { newEmail: string; password?: string }) {
  return apiFetch<{ pendingEmail: string }>("/api/v1/auth/me/email", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function resendEmailChange() {
  return apiFetch<{ pendingEmail: string }>("/api/v1/auth/me/email/resend", { method: "POST" });
}

export function confirmEmailChange(code: string) {
  return apiFetch<ApiUser>("/api/v1/auth/me/email/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function cancelEmailChange() {
  return apiFetch<{ success: boolean }>("/api/v1/auth/me/email", { method: "DELETE" });
}

export function changePassword(input: { currentPassword?: string; newPassword: string }) {
  return apiFetch<ApiUser>("/api/v1/auth/password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// Permanently deletes the account. Re-confirm with the password, or — for a
// Google-only account — by typing the account email back.
export type DeletionReason =
  | "got_the_job"
  | "not_useful"
  | "too_expensive"
  | "poor_results"
  | "privacy"
  | "other_service"
  | "other";

export function deleteAccount(input: { password?: string; confirmEmail?: string; reason?: DeletionReason; comment?: string }) {
  return apiFetch<{ success: boolean }>("/api/v1/auth/me", {
    method: "DELETE",
    body: JSON.stringify(input),
  });
}

// Ends every session on every device, including this one.
export function logoutAll() {
  return apiFetch<{ success: boolean }>("/api/v1/auth/logout-all", { method: "POST" });
}

// Best-effort — clears the httpOnly refresh cookie server-side. The access
// token itself is cleared client-side regardless (see useLogout).
export function logout() {
  return apiFetch<{ success: boolean }>("/api/v1/auth/logout", { method: "POST" });
}

// ---- Career profiles (see the backend's schemas/profile-content.schema.ts)

export type ProfileItemSource = "manual" | "cv" | "upload" | "freestyle" | "clarification" | "enhance";

export interface ProfileItemMeta {
  source: ProfileItemSource;
  sourceCvId?: string;
  /** True once edited by hand — automatic merges never touch it. */
  locked: boolean;
  aliases?: string[];
  addedAt: string;
  updatedAt?: string;
}

/** Every list item in profile content. The server owns `id` and `meta`; new items are sent without them. */
export type ProfileItem<T> = T & { id?: string; meta?: ProfileItemMeta };

export type ProfileBullet = { id?: string; label?: string; text: string };
type ArrayItem<T> = T extends readonly (infer U)[] ? U : never;
type CvItem<K extends keyof CVContentDTO> = ArrayItem<NonNullable<CVContentDTO[K]>>;
type WithBullets<T> = Omit<T, "bullets"> & { bullets: ProfileBullet[] };

export interface ProfileContentDTO {
  headline?: string;
  summary?: string;
  location?: string;
  interests: string[];
  links: ProfileItem<{ label: string; url: string }>[];
  experience: ProfileItem<WithBullets<CvItem<"experience">> & { company: string; role: string }>[];
  education: ProfileItem<WithBullets<CvItem<"education">> & { institution: string }>[];
  projects: ProfileItem<WithBullets<CvItem<"projects">> & { name: string }>[];
  certifications: ProfileItem<CvItem<"certifications"> & { name: string }>[];
  languages: ProfileItem<CvItem<"languages"> & { language: string }>[];
  awards: ProfileItem<CvItem<"awards"> & { title: string }>[];
  publications: ProfileItem<CvItem<"publications"> & { title: string }>[];
  volunteering: ProfileItem<WithBullets<CvItem<"volunteering">> & { organization: string }>[];
  courses: ProfileItem<CvItem<"courses"> & { name: string }>[];
  memberships: ProfileItem<CvItem<"memberships"> & { organization: string }>[];
  presentations: ProfileItem<CvItem<"presentations"> & { title: string }>[];
  references: ProfileItem<CvItem<"references"> & { name: string }>[];
  personalDetails: ProfileItem<{ label: string; value: string }>[];
  research: ProfileItem<WithBullets<CVPositionDTO> & { title: string }>[];
  teaching: ProfileItem<WithBullets<CVPositionDTO> & { title: string }>[];
  activities: ProfileItem<WithBullets<CVPositionDTO> & { title: string }>[];
  skills: ProfileItem<{ name: string }>[];
  skillGroups: ProfileItem<{ category: string; items: string[] }>[];
  dismissedKeys?: string[];
}

export type ProfileSection = Exclude<keyof ProfileContentDTO, "headline" | "summary" | "location" | "interests" | "dismissedKeys">;

export interface ProfileChangeSummary {
  added: Partial<Record<string, number>>;
  updated: Partial<Record<string, number>>;
  removed: Partial<Record<string, number>>;
}

/** One item of a profile update, for "see what changes" (backend: ProfileChangeDetail). */
export interface ProfileChangeDetail {
  section: string;
  /** added: new item. updated: gains details. kept_edited / kept_removed: left alone on purpose. */
  change: "added" | "updated" | "kept_edited" | "kept_removed";
  label: string;
  sublabel?: string;
  /** Fields that were empty and get a value. */
  filled?: string[];
  newBullets?: string[];
  newValues?: string[];
  /** Headline / summary / location text. */
  text?: string;
}

export interface ApiCareerProfile {
  id: string;
  title: string;
  roleKey: string;
  seniority: string | null;
  occupationId: string | null;
  occupationTitle: string | null;
  occupationCategory: string | null;
  origin: "manual" | "cv";
  version: number;
  headline: string | null;
  counts: Partial<Record<ProfileSection, number>>;
  documentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiProfileChange {
  id: string;
  kind: "create" | "manual_edit" | "merge_cv" | "wording" | "revert";
  cvDocumentId: string | null;
  fromVersion: number;
  toVersion: number;
  summary: (Partial<ProfileChangeSummary> & Record<string, unknown>) | null;
  createdAt: string;
}

export interface ApiCareerProfileDetail extends ApiCareerProfile {
  content: ProfileContentDTO;
  documents: {
    id: string;
    title: string | null;
    templateId: string;
    status: string;
    profileVersion: number | null;
    tailored: boolean;
    createdAt: string;
    updatedAt: string;
  }[];
  changes: ApiProfileChange[];
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  reason: string;
  type: "text" | "textarea" | "select" | "date";
  required: boolean;
  options?: string[];
}

export interface JobAnalysis {
  mismatch: false;
  gaps?: string[];
}

// Mirrors the backend's cv-content.schema.ts. A bullet is `{ label?, text }`;
// content saved before bullets were structured may still hold plain strings,
// so readers accept both (see cv-mapper.ts's toBullet).
export interface CVBulletDTO {
  label?: string;
  text?: string;
}

export interface CVContentDTO {
  personal?: {
    full_name?: string;
    title?: string;
    email?: string;
    phone?: string;
    location?: string;
    /** display: the address itself ("url") or the label as clickable text ("label"); unset keeps the template's default. */
    links?: { label?: string; url?: string; display?: "url" | "label" }[];
    /** data:image/...;base64 — uploaded in the editor, never AI-generated. */
    photo?: string;
  };
  summary?: string;
  experience?: {
    company?: string;
    role?: string;
    location?: string;
    url?: string;
    start_date?: string;
    end_date?: string;
    bullets?: (CVBulletDTO | string)[];
  }[];
  education?: {
    institution?: string;
    degree?: string;
    field?: string;
    location?: string;
    gpa?: string;
    start_date?: string;
    end_date?: string;
    honors?: string;
    bullets?: (CVBulletDTO | string)[];
  }[];
  skills?: string[];
  skillGroups?: { category?: string; items?: string[] }[];
  certifications?: { name?: string; issuer?: string; date?: string; expires?: string; url?: string }[];
  projects?: {
    name?: string;
    subtitle?: string;
    description?: string;
    tech?: string[];
    url?: string;
    bullets?: (CVBulletDTO | string)[];
  }[];
  languages?: { language?: string; proficiency?: string }[];
  awards?: { title?: string; issuer?: string; date?: string; description?: string }[];
  publications?: { title?: string; authors?: string; venue?: string; date?: string; url?: string }[];
  volunteering?: {
    organization?: string;
    role?: string;
    location?: string;
    start_date?: string;
    end_date?: string;
    bullets?: (CVBulletDTO | string)[];
  }[];
  courses?: { name?: string; institution?: string; date?: string }[];
  memberships?: { organization?: string; role?: string; start_date?: string; end_date?: string }[];
  presentations?: { title?: string; event?: string; date?: string; url?: string }[];
  interests?: string[];
  references?: {
    name?: string;
    title?: string;
    organization?: string;
    relationship?: string;
    email?: string;
    phone?: string;
  }[];
  personalDetails?: { label?: string; value?: string }[];
  research?: CVPositionDTO[];
  teaching?: CVPositionDTO[];
  activities?: CVPositionDTO[];
  consent?: string;
}

/** Research, teaching and activities share the experience-like shape. */
export interface CVPositionDTO {
  title?: string;
  organization?: string;
  location?: string;
  start_date?: string;
  end_date?: string;
  bullets?: (CVBulletDTO | string)[];
}

export interface ApiCvDocument {
  id: string;
  /** Pay-per-resume: what unlocking this resume's download costs, and when it was paid for. */
  unlockProduct?: CvUnlockProduct | null;
  lockedTier?: PlanTier | null;
  unlockedAt?: string | null;
  profileId: string | null;
  profileVersion?: number | null;
  // The document's own display name, distinct from content.personal.title
  // (the candidate's job title/headline inside the resume itself).
  title: string | null;
  templateId: string;
  content: CVContentDTO;
  /** The job it was tailored to, if any — kept so later saves don't drop it. */
  jobDescription?: string | null;
  /** The resume score (lib/cv-score), stored on every save. Null until first scored. */
  score?: number | null;
  scoreVersion?: string | null;
  /** The job description's AI-extracted requirements, for the score's job match (see POST /cv/:id/job-analysis). */
  jobRequirements?: StoredJobRequirements | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  // Only present on the response from generateCv() when it actually ran the
  // AI (as opposed to persisting an already-analyzed candidateData).
  questions?: ClarificationQuestion[];
  jobAnalysis?: JobAnalysis | null;
}

export interface AnalyzeResult {
  candidateData: CVContentDTO;
  questions: ClarificationQuestion[];
  jobAnalysis: JobAnalysis | null;
  /** A brand-new flow's charge — generateCv must pass it to save this content. */
  chargeToken?: string;
  /** How this resume was paid for; `lock` set when it must be paid for at download. */
  billing?: { kind: "free" | "plan" | "pay_later" | "unmetered"; lock: { product: CvUnlockProduct; tier: PlanTier; price: number } | null } | null;
}

export interface GenerateCvMismatch {
  mismatch: true;
  reason: string;
  missing: string[];
}

export interface ApiCvImport {
  id: string;
  rawText: string | null;
  // Best-effort regex guesses from the extracted text (see the backend's
  // importExtraction.service.ts).
  extractedData: { personal?: { full_name?: string; email?: string; phone?: string } } | null;
  status: "pending" | "complete" | "failed";
  error: string | null;
}

// Uploads a resume file (pdf/docx/png/jpg/jpeg) for OCR/text extraction —
// backed by pdf-parse, mammoth and tesseract.js on the server.
export function uploadCvImport(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch<ApiCvImport>("/api/v1/imports", {
    method: "POST",
    body: formData,
  });
}

const profilePath = (id: string) => `/api/v1/profiles/${encodeURIComponent(id)}`;

export function listProfiles() {
  return apiFetch<ApiCareerProfile[]>("/api/v1/profiles");
}

export function getProfile(id: string) {
  return apiFetch<ApiCareerProfileDetail>(profilePath(id));
}

/** Pro only. 409 PROFILE_ROLE_EXISTS (details.existingProfileId) when the role already has a profile. */
export function createProfile(input: {
  title: string;
  occupationId?: string;
  content?: Partial<ProfileContentDTO>;
  copyFromProfileId?: string;
}) {
  return apiFetch<ApiCareerProfileDetail>("/api/v1/profiles", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Pro only. `version` is the one the client loaded — 409 PROFILE_VERSION_CONFLICT if it changed since. */
export function updateProfile(
  id: string,
  input: { version: number; title?: string; occupationId?: string | null; content?: ProfileContentDTO }
) {
  return apiFetch<ApiCareerProfileDetail>(profilePath(id), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteProfile(id: string) {
  return apiFetch<{ success: boolean }>(profilePath(id), { method: "DELETE" });
}

export function revertProfileChange(id: string, changeId: string, version: number) {
  return apiFetch<ApiCareerProfileDetail>(`${profilePath(id)}/changes/${encodeURIComponent(changeId)}/revert`, {
    method: "POST",
    body: JSON.stringify({ version }),
  });
}

/** The profile in resume shape (account contact details filled in) — the source for a new resume. */
export function getProfileCvContent(id: string) {
  return apiFetch<{ content: CVContentDTO; profileVersion: number }>(`${profilePath(id)}/cv-content`);
}

export interface WordingProposal {
  /** "summary", or "<section>:<profile item id>" — what gets sent back to approve it. */
  key: string;
  section: ProfileSection | "summary";
  label: string;
  before: string[];
  after: string[];
  /** The user edited this entry by hand before. */
  locked: boolean;
}

export interface WordingPreview {
  profile: { id: string; title: string; version: number } | null;
  reason: "tailored" | "no_profile" | "updates_off" | null;
  proposals: WordingProposal[];
}

/** Enhance: improved wording that differs from the profile, entry by entry. Read-only. Pro only. */
export function previewCvWording(input: { cvDocumentId: string; sourceCvId?: string }) {
  return apiFetch<WordingPreview>("/api/v1/profiles/wording/preview", { method: "POST", body: JSON.stringify(input) });
}

/** Saves the approved proposals (by key) to the profile and links the resume. */
export function applyCvWording(profileId: string, input: { cvDocumentId: string; version: number; keys: string[] }) {
  return apiFetch<{ profile: ApiCareerProfileDetail; applied: number; changeId: string | null }>(
    `${profilePath(profileId)}/wording`,
    { method: "POST", body: JSON.stringify(input) }
  );
}

export interface ProfileSuggestion {
  roleTitle: string | null;
  /** The profile this resume is the same role as, and what merging would change. */
  match: {
    profileId: string;
    title: string;
    via: "role" | "occupation" | "ai";
    preview: ProfileChangeSummary;
    /** The same change, item by item (older servers don't send it). */
    details?: ProfileChangeDetail[];
  } | null;
  /** Related roles — offered as "add to this instead", never merged automatically. */
  related: { profileId: string; title: string }[];
  newProfilePreview: ProfileChangeSummary;
  /** What a new profile would hold, item by item. */
  newProfileDetails?: ProfileChangeDetail[];
  linkedProfileId: string | null;
  /** The change against the profile asked about (targetProfileId), whatever the role match says. */
  target?: { profileId: string; title: string; preview: ProfileChangeSummary; details: ProfileChangeDetail[] } | null;
  autoSync: ProfileAutoSync;
}

/** Which profile a new resume belongs to, and what saving it would change. Read-only. Pro only. */
export function suggestProfileForCv(input: { cvDocumentId: string; factsOnly?: boolean; profileId?: string }) {
  return apiFetch<ProfileSuggestion>("/api/v1/profiles/suggest-for-cv", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/**
 * Creates a profile from a resume (omit profileId) or merges the resume into one, and
 * links the resume. Pro only. `changeId` (when something changed) can be passed
 * to revertProfileChange to undo.
 */
export function syncCvIntoProfile(input: {
  cvDocumentId: string;
  profileId?: string;
  title?: string;
  occupationId?: string;
  factsOnly?: boolean;
}) {
  return apiFetch<{
    profile: ApiCareerProfileDetail;
    summary: ProfileChangeSummary;
    details?: ProfileChangeDetail[];
    created: boolean;
    changeId: string | null;
  }>(
    "/api/v1/profiles/from-cv",
    { method: "POST", body: JSON.stringify(input) }
  );
}

// Omit profileId to create a standalone resume not attached to any career profile.
// sourceCvId: the resume this one copies — a resume still to be paid for stays locked in the copy.
export function createCvDocument(profileId?: string, templateId = "default", sourceCvId?: string) {
  return apiFetch<ApiCvDocument>("/api/v1/cv", {
    method: "POST",
    body: JSON.stringify({ profileId, templateId, sourceCvId }),
  });
}

// Omit profileId to list every resume document the user owns — across all of
// their career profiles and standalone (unattached) documents alike.
export function listCvDocuments(profileId?: string) {
  const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
  return apiFetch<ApiCvDocument[]>(`/api/v1/cv${query}`);
}

export function getCvDocument(cvId: string) {
  return apiFetch<ApiCvDocument>(`/api/v1/cv/${encodeURIComponent(cvId)}`);
}

export function deleteCvDocument(cvId: string) {
  return apiFetch<{ success: boolean }>(`/api/v1/cv/${encodeURIComponent(cvId)}`, {
    method: "DELETE",
  });
}

// Which dashboard tab a resume flow started from (see entitlement.service.ts on the backend).
export type CvFlowType = "create" | "tailor" | "improve";

// Runs the same combined AI analysis /cv/analyze does, without persisting
// anything — structuring, tailoring, job compatibility, and clarification
// questions all come back together (see the backend's clarification.rules.ts
// for why this stays one AI call).
export function analyzeCv(input: {
  sourceText: string;
  jobDescription?: string;
  name?: string;
  email?: string;
  enhancementLevel?: number;
  templateId?: string;
  // A short instruction for what to emphasize/rewrite toward (e.g. the
  // Enhance flow's improvement-goal field) — kept out of sourceText so the
  // AI treats it as a directive, not more candidate narrative.
  focusInstructions?: string;
  // Which flow this is — charges the resume when it isn't charged yet.
  flowType?: CvFlowType;
  // A flow's own refine/re-analysis call, once the document exists. Free when
  // the resume is already charged; charged here when it isn't (a copied resume).
  cvDocumentId?: string;
  // Past the free resume / a Plus limit: go on, and pay for this resume at download.
  payLater?: boolean;
  // The saved resume / career profile this flow reworks (prices it as tailored / improved).
  sourceCvId?: string;
  sourceProfileId?: string;
}) {
  return apiFetch<AnalyzeResult | GenerateCvMismatch>("/api/v1/cv/analyze", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// Stateless AI rewrite of just the summary field — grounded by (but never
// adding facts from) the rest of the resume. Powers the editor's "AI Polish"
// action on the Summary section.
export function polishSummary(input: {
  summary: string;
  title?: string;
  skills?: string[];
  experienceBullets?: string[];
}) {
  return apiFetch<{ summary: string }>("/api/v1/cv/polish-summary", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// ---- resume score (lib/cv-score) ----

/** What CVDocument.jobRequirements holds; `data: null` means the text wasn't a job description. */
export interface StoredJobRequirements {
  jdHash: string;
  data: ScoreJobRequirements | null;
}

/** Extracts (once per job description, then cached on the document) what the job asks for. */
export function analyzeJobRequirements(cvId: string, jobDescription?: string) {
  return apiFetch<{ jobRequirements: StoredJobRequirements; score: number; scoreVersion: string }>(`/api/v1/cv/${cvId}/job-analysis`, {
    method: "POST",
    body: JSON.stringify(jobDescription !== undefined ? { jobDescription } : {}),
  });
}

export interface CvReviewTip {
  section: string;
  text: string;
}

/** The score panel's "AI check": written tips that never change the score. */
export function reviewCv(cvId: string, content?: CVContentDTO) {
  return apiFetch<{ tips: CvReviewTip[] }>(`/api/v1/cv/${cvId}/review`, {
    method: "POST",
    body: JSON.stringify(content ? { content } : {}),
  });
}

/** The rewritten parts of a polished resume — only the ones that changed. */
export interface CvPolishPatch {
  summary?: string;
  headline?: string;
  experience?: { index: number; bullets: string[] }[];
  skillGroups?: { category: string; items: string[] }[];
}

/** Pro "AI polish": rewrites the targeted parts to fix failing score checks. Nothing is saved. */
export function polishCv(cvId: string, input: { content?: CVContentDTO; targets: "all" | PolishTarget[] }) {
  return apiFetch<{ patch: CvPolishPatch; score: number; projectedScore: number }>(`/api/v1/cv/${cvId}/polish`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// Persists a resume document. Either pass sourceText (runs the AI here, same as
// analyzeCv) or analyzedContent (the candidateData from a prior analyzeCv()
// call — skips the AI call and just validates + saves it).
export function generateCv(
  cvId: string,
  input: {
    sourceText?: string;
    analyzedContent?: CVContentDTO;
    jobDescription?: string;
    name?: string;
    enhancementLevel?: number;
    focusInstructions?: string;
    /** Replace the document's content instead of only filling empty fields
     * — for a deliberate re-generation (refine), not a first fill. */
    replaceContent?: boolean;
    /** From analyzeCv — needed to save AI content into a resume not charged yet. */
    chargeToken?: string;
  }
) {
  return apiFetch<ApiCvDocument | GenerateCvMismatch>(`/api/v1/cv/${cvId}/generate`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// null detaches the document from any career profile.
export function moveCvDocumentProfile(cvId: string, profileId: string | null) {
  return apiFetch<ApiCvDocument>(`/api/v1/cv/${cvId}/profile`, {
    method: "PATCH",
    body: JSON.stringify({ profileId }),
  });
}

export function updateCvContent(
  cvId: string,
  input: { content?: CVContentDTO; jobDescription?: string | null; title?: string; templateId?: string }
) {
  return apiFetch<ApiCvDocument>(`/api/v1/cv/${cvId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// Validates the document is complete (personal, >=1 experience, >=1 skill)
// and marks it "final" — required before it can be rendered to PDF. Throws
// an ApiError with code INCOMPLETE_DOCUMENT (422) if required fields are
// missing, or leaves an already-final document as-is.
export function finalizeCvDocument(cvId: string) {
  return apiFetch<ApiCvDocument>(`/api/v1/cv/${cvId}/finalize`, { method: "POST" });
}

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "CANCELLED" | "EXPIRED";

// A Chapa payment record — today only "PRO_SUBSCRIPTION" (a 1-month gomoxie
// Pro period; Chapa can't auto-renew, see the backend's grantChapaProPeriod).
export interface ApiPayment {
  id: string;
  productType: string;
  resourceId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

// Re-verifies a still-pending Chapa payment against Chapa server-side and
// returns its current status (this is what actually grants the Pro period
// on success, alongside Chapa's own webhook) — never resolve access from a
// redirect's query string alone, always confirm through this endpoint. Used
// by the Chapa return page after a Pro-subscription checkout.
export function getPaymentStatus(paymentId: string) {
  return apiFetch<ApiPayment>(`/api/v1/payments/${paymentId}/status`);
}

// Mirrors Dodo's subscription status verbatim (and "active" for a Chapa
// period). Null until the user's first paid plan has synced.
export type SubscriptionStatus =
  | "pending"
  | "active"
  | "on_hold"
  | "paused"
  | "cancelled"
  | "failed"
  | "expired"
  | "past_due"
  | null;

/** "POLAR" only on rows left over from the retired Polar sandbox; never a paid plan. */
export type SubscriptionProvider = "DODO" | "CHAPA" | "POLAR" | null;

export type PlanTier = "free" | "plus" | "pro";
export type PaidTier = "plus" | "pro";
/** A subscription's billing period. */
export type BillingPeriod = "weekly" | "monthly" | "quarterly";
/** Kept for older callers: a subscription's billing period. */
export type SubscriptionPlan = BillingPeriod;
export type CvUnlockProduct = "cv_new" | "cv_edit";

export interface FlowUsage {
  /** null = unlimited (Pro). */
  limit: number | null;
  used: number;
  remaining: number | null;
}

export interface SubscriptionStatusResult {
  /** "free" | "plus" | "pro" — optional only for an older backend. */
  tier?: PlanTier;
  /** Plus or Pro. */
  isPaid?: boolean;
  /** Pro only (not Plus). */
  isPro: boolean;
  freeCreateUsed: boolean;
  freeTailorUsed: boolean;
  freeImproveUsed: boolean;
  /** Free's one cover letter is still there to use (false on paid plans: they write as many as they like). */
  freeCoverLetterLeft?: boolean;
  subscriptionStatus: SubscriptionStatus;
  subscriptionProvider: SubscriptionProvider;
  /** The plan's billing period. */
  plan?: BillingPeriod | "lifetime" | null;
  planSource?: "subscription" | "grant" | "lifetime" | null;
  /** On a retired single-plan subscription (now Plus). */
  legacyPlan?: boolean;
  /** When this period's limits reset. */
  periodEndsAt?: string | null;
  hasLifetime?: boolean;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  // True once the user has paid before but has no paid plan now — shows a
  // "your plan expired, renew" prompt instead of a first-time upgrade pitch.
  isExpired: boolean;
  proSource?: "subscription" | "grant" | null;
  proGrantExpiresAt?: string | null;
  // What this user may use right now — the backend enforces the same rules.
  features?: { careerProfiles: boolean; polishSummary: boolean; cvImport: boolean; aiPolish?: boolean };
  /** What each flow may still do on this plan (on Free, each is the shared free pool). */
  freeUses?: Record<CvFlowType, FlowUsage>;
  free?: FlowUsage;
  /**
   * count: locked resumes they have now (what's "waiting to be paid for").
   * inUse: slots of the pay-later cap taken — also counts pay-later resumes deleted in the last 30 days.
   */
  unpaidCvs?: { count: number; inUse?: number; cap: number };
}

/** The user's plan, falling back sensibly for an older backend. */
export function planTier(status: SubscriptionStatusResult | undefined): PlanTier {
  return status?.tier ?? (status?.isPro ? "pro" : "free");
}

/** Plus or Pro. */
export function isPaidPlan(status: SubscriptionStatusResult | undefined): boolean {
  return status?.isPaid ?? planTier(status) !== "free";
}

/** Can write a cover letter now: any paid plan, or Free's one free letter. */
export function canWriteCoverLetter(status: SubscriptionStatusResult | undefined): boolean {
  return isPaidPlan(status) || Boolean(status?.freeCoverLetterLeft);
}

/** Career profiles come with Plus and Pro, or a grant of just this feature. */
export function canUseCareerProfiles(status: SubscriptionStatusResult | undefined): boolean {
  return status?.features?.careerProfiles ?? isPaidPlan(status);
}

// The single source of truth for plan access and usage — never derive either
// from client-side state.
export function getSubscriptionStatus() {
  return apiFetch<SubscriptionStatusResult>("/api/v1/subscriptions/status");
}

/** The public price list (GET /api/v1/pricing) — signed out too. */
export interface PricingCatalog {
  currency: string;
  free: { generations: number; unpaidCvCap: number };
  plans: Record<PaidTier, Record<BillingPeriod, { price: number; available: boolean }>>;
  plusLimits: Record<BillingPeriod, Record<CvFlowType, number>>;
  lifetime: {
    price: number;
    limits: Record<CvFlowType, number>;
    offer: {
      available: boolean;
      /** Shown on the pricing cards even before it can be bought (older backends: use `available`). */
      listed?: boolean;
      configured?: boolean;
      display: "seats" | "countdown";
      endsAt: string | null;
      soldOut: boolean;
      ended: boolean;
    };
  };
  payPerCv: Record<CvUnlockProduct, { price: number; available: boolean }>;
}

export function getPricing() {
  return apiFetch<PricingCatalog>("/api/v1/pricing");
}

export interface CheckoutResult {
  checkoutUrl: string;
}

// Starts a Dodo checkout for a Plus or Pro subscription. The backend
// identifies the user from the auth token — never pass a user id here.
export function createSubscriptionCheckout(tier: PaidTier, period: BillingPeriod = "monthly") {
  return apiFetch<CheckoutResult>("/api/v1/subscriptions/checkout", {
    method: "POST",
    body: JSON.stringify({ provider: "dodo", tier, period }),
  });
}

export type OneTimePurchase = { product: "plus_lifetime" } | { product: "cv_unlock"; cvDocumentId: string };

// A one-time Dodo checkout: Plus Lifetime, or unlocking one resume's download.
// Fulfillment happens off Dodo's webhook once payment is confirmed.
export function createPurchaseCheckout(purchase: OneTimePurchase) {
  return apiFetch<CheckoutResult>("/api/v1/purchases/checkout", {
    method: "POST",
    body: JSON.stringify(purchase),
  });
}

// Schedules cancellation at the end of the current billing period — the plan
// and the subscription stay active until then, nothing already paid is
// refunded, and it simply won't renew afterward. Never an immediate revoke.
// Returns the same shape as getSubscriptionStatus().
export function cancelSubscription() {
  return apiFetch<SubscriptionStatusResult>("/api/v1/subscriptions/cancel", { method: "POST" });
}

// Switches an active subscription to another plan or billing period. The
// current plan ends and the new one replaces it on the same subscription
// (prorated — never billed twice). Also lifts a scheduled cancellation.
export function changeSubscriptionPlan(tier: PaidTier, period: BillingPeriod) {
  return apiFetch<SubscriptionStatusResult>("/api/v1/subscriptions/change-plan", {
    method: "POST",
    body: JSON.stringify({ tier, period }),
  });
}

// Reverses a pending cancel-at-period-end — the subscription goes back to
// renewing normally.
export function resumeSubscription() {
  return apiFetch<SubscriptionStatusResult>("/api/v1/subscriptions/resume", { method: "POST" });
}

/** A download refused because the resume must be paid for first: what unlocking it costs. */
export function cvUnlockFromError(err: unknown): { cvDocumentId: string; product: CvUnlockProduct; price: number } | null {
  if (!(err instanceof ApiError) || err.code !== "CV_PAYMENT_REQUIRED") return null;
  const { cvDocumentId, product, price } = err.details;
  if (typeof cvDocumentId !== "string") return null;
  return { cvDocumentId, product: product === "cv_edit" ? "cv_edit" : "cv_new", price: typeof price === "number" ? price : 2.99 };
}

// Not run through apiFetch: the response body is a raw PDF stream, not JSON.
export async function downloadCvPdf(cvId: string): Promise<Blob> {
  const res = await authedFetch(`/api/v1/cv/${encodeURIComponent(cvId)}/download`);

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const { code, message, ...details } = body?.error ?? {};
    // CV_PAYMENT_REQUIRED carries { cvDocumentId, product, price } for the unlock dialog.
    throw new ApiError(res.status, code ?? "DOWNLOAD_FAILED", message ?? "Could not download the PDF", details);
  }

  return res.blob();
}

export interface ApiCvTemplate {
  id: string;
  name: string;
  description: string;
  /** Gallery grouping: "Simple" | "Professional" | "Academic" | "Two-column". */
  category: string;
  hasPhoto: boolean;
  twoColumn: boolean;
  /** Catalog sections the template renders, in order — also the editor's section list. */
  sections: { key: string; label: string }[];
  /** Sections the AI asks about when the user's material has nothing for them. */
  askIfMissing: string[];
  isDefault: boolean;
}

// The templates the backend can actually render (preview and PDF share them).
export function listCvTemplates() {
  return apiFetch<ApiCvTemplate[]>("/api/v1/templates");
}

// Renders unsaved editor content with the same template the PDF download
// uses — the editor shows this HTML in an iframe, so the preview is the PDF.
export function previewCvHtml(templateId: string, content: CVContentDTO, showMissing = false) {
  return apiFetch<{ html: string }>("/api/v1/cv/preview", {
    method: "POST",
    body: JSON.stringify({ templateId, content, showMissing }),
  });
}

// One of the user's saved resumes rendered with its own template — for resume cards.
export function getCvThumbnail(cvId: string) {
  return apiFetch<{ html: string }>(`/api/v1/cv/${encodeURIComponent(cvId)}/thumbnail`);
}

// A template rendered with its fictional sample resume — for gallery thumbnails.
// Every template has exactly one sample person.
export interface CvTemplateSample {
  html: string;
  /** The sample person's headline, e.g. "Data Analyst". */
  label: string;
}

/** `story`: one of the landing page's before/after people instead of the template's own sample person. */
export function getCvTemplateSample(templateId: string, story?: string) {
  const query = story ? `?story=${encodeURIComponent(story)}` : "";
  return apiFetch<CvTemplateSample>(`/api/v1/templates/${encodeURIComponent(templateId)}/sample${query}`);
}

export interface PlanChangePreview {
  /** "now": an upgrade, charged chargeNow (cents) today; "renewal": switches on effectiveAt, nothing charged until then. */
  timing: "now" | "renewal";
  chargeNow: number;
  currency: string | null;
  effectiveAt: string | null;
  /** The new plan's price each period, in dollars. */
  renewalPrice: number;
}

/** What switching plan would do, for the confirmation before it happens. */
export function previewPlanChange(tier: PaidTier, period: BillingPeriod) {
  return apiFetch<PlanChangePreview>("/api/v1/subscriptions/change-plan/preview", {
    method: "POST",
    body: JSON.stringify({ tier, period }),
  });
}

/**
 * Back from Dodo's checkout: asks the backend to read the subscription /
 * payment the return URL names from Dodo and apply it now, instead of only
 * waiting for Dodo's webhook (which never reaches a local backend).
 */
export function confirmCheckoutReturn(ids: { subscriptionId?: string; paymentId?: string }) {
  return apiFetch<{ applied: { subscription: string | null; payment: boolean } }>("/api/v1/subscriptions/confirm-return", {
    method: "POST",
    body: JSON.stringify(ids),
  });
}

export interface ScheduledPlanChange {
  tier: PaidTier;
  period: BillingPeriod;
  effectiveAt: string;
}

/** The plan change waiting for the next renewal, if any. */
export function getScheduledPlanChange() {
  return apiFetch<ScheduledPlanChange | null>("/api/v1/subscriptions/scheduled-change");
}
