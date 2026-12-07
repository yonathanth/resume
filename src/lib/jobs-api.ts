// Jobs: search, matches, fit analysis, saved jobs (the tracker), cover letters
// and job preferences. Mirrors the backend's routes/jobs*.routes.ts.

import { apiFetch, ApiError, authedFetch } from "@/lib/api";

export type WorkplaceType = "remote" | "hybrid" | "onsite" | "unknown";
export type EmploymentType = "full_time" | "part_time" | "contract" | "internship" | "temporary";
export type Seniority = "entry" | "mid" | "senior" | "lead" | "executive";
export type TrackerStatus = "saved" | "applied" | "interviewing" | "offer" | "rejected";
export type AlertFrequency = "off" | "daily" | "weekly";

export interface JobSummary {
  id: string;
  title: string;
  companyName: string;
  department?: string | null;
  employmentType: EmploymentType | null;
  workplaceType: WorkplaceType;
  locationText: string | null;
  countryCodes?: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: "year" | "month" | "hour" | null;
  postedAt: string | null;
  firstSeenAt: string;
  closedAt?: string | null;
  /** The posting's language (ISO 639-1), when known. */
  language?: string | null;
}

export interface JobDetail extends JobSummary {
  descriptionHtml: string;
  url: string;
  applyUrl: string;
  closedAt: string | null;
  source: string;
}

/** Kinds of work the search's chips filter by (the backend's services/jobs/categories.ts). */
export type JobCategory =
  | "healthcare"
  | "sales"
  | "admin"
  | "customer_service"
  | "engineering"
  | "finance"
  | "marketing"
  | "retail_hospitality"
  | "trades_logistics"
  | "education";

export interface JobSearchParams {
  q?: string;
  category?: JobCategory;
  country?: string;
  workplace?: Exclude<WorkplaceType, "unknown">[];
  employmentType?: EmploymentType[];
  postedWithinDays?: number;
  page?: number;
  pageSize?: number;
}

export interface JobSearchResult {
  items: JobSummary[];
  total: number;
  page: number;
  pageSize: number;
}

function query(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) search.set(key, value.join(","));
    } else search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}

export function searchJobs(params: JobSearchParams) {
  return apiFetch<JobSearchResult>(`/api/v1/jobs${query(params)}`);
}

export function getJob(id: string) {
  return apiFetch<JobDetail>(`/api/v1/jobs/${encodeURIComponent(id)}`);
}

// ── Matching

export interface JobPreferences {
  targetTitles: string[];
  countries: string[];
  /** Cities to narrow matches to (keys from listMetros). Empty: anywhere in `countries`. */
  metros: string[];
  /** With cities chosen: also match remote jobs open in their countries. */
  includeRemote: boolean;
  workplaceTypes: Exclude<WorkplaceType, "unknown">[];
  employmentTypes: EmploymentType[];
  seniority: Seniority | null;
  salaryMin: number | null;
  salaryCurrency: string | null;
  cvDocumentId: string | null;
  /** Pro: a career profile to match on instead of a resume. */
  careerProfileId: string | null;
  alertFrequency: AlertFrequency;
}

/** What matching reads: a resume, a career profile (Pro), or only job titles (poor matches). */
export type MatchingBasis = "resume" | "profile" | "titles";

export interface MatchesState {
  status: "needs_profile" | "stale" | "ready";
  matchedAt: string | null;
  basedOn: MatchingBasis | null;
  /** The resume or career profile matched on, by name. Null when matching on titles or nothing. */
  source: { kind: "resume" | "profile"; id: string; name: string } | null;
  /** The resume they chose was deleted: matching uses `source` for now; ask them to choose again. */
  chosenResumeMissing: boolean;
}

export interface MatchingCv {
  id: string;
  title: string | null;
  headline: string | null;
  /** Tailored for one listed job: a poor choice to match every job on. */
  tailored: boolean;
  updatedAt: string;
}

/** A city matches can be narrowed to. */
export interface Metro {
  key: string;
  name: string;
  country: string;
}

export function listMetros() {
  return apiFetch<{ items: Metro[] }>("/api/v1/jobs/metros");
}

export interface PreferencesResponse {
  preferences: JobPreferences;
  suggestedTitles: string[];
  cvs: MatchingCv[];
  /** Career profiles they could match on (Pro). */
  careerProfiles: { id: string; title: string; updatedAt: string }[];
  matches: MatchesState;
}

export function getJobPreferences() {
  return apiFetch<PreferencesResponse>("/api/v1/jobs/preferences");
}

export function saveJobPreferences(preferences: JobPreferences) {
  return apiFetch<{ preferences: JobPreferences; matches: MatchesState }>("/api/v1/jobs/preferences", {
    method: "PUT",
    body: JSON.stringify(preferences),
  });
}

export function refreshJobMatches() {
  return apiFetch<{ matched: number; aiRanked: boolean; matches: MatchesState }>("/api/v1/jobs/matches/refresh", { method: "POST" });
}

export interface JobMatchItem {
  job: JobSummary;
  /** null when locked (Free, past the top matches). */
  score: number | null;
  reason: string | null;
  analyzed: boolean;
  locked: boolean;
}

export interface MatchesPage extends MatchesState {
  plan: "free" | "pro";
  freeLimit: number;
  total: number;
  page: number;
  pageSize: number;
  items: JobMatchItem[];
}

export function listJobMatches(page = 1, pageSize = 20) {
  return apiFetch<MatchesPage>(`/api/v1/jobs/matches${query({ page, pageSize })}`);
}

export interface JobFit {
  jobId: string;
  score: number;
  analyzedAt: string;
  summary: string;
  strengths: string[];
  gaps: string[];
  gapsCount: number;
  matchedKeywords: string[];
  matchedKeywordsCount: number;
  missingKeywords: string[];
  missingKeywordsCount: number;
  /** Free: gaps and missing keywords are only counted. */
  locked: boolean;
}

export function getJobFit(jobId: string) {
  return apiFetch<JobFit>(`/api/v1/jobs/${encodeURIComponent(jobId)}/fit`);
}

// ── Saved jobs / tracker

export interface SavedJob {
  status: TrackerStatus;
  note: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
  job: JobSummary & { applyUrl: string; closedAt: string | null };
}

export interface SavedJobsResult {
  items: SavedJob[];
  counts: Record<TrackerStatus, number>;
  total: number;
  /** Free's cap on saved jobs; null on Pro. */
  limit: number | null;
}

export function listSavedJobs() {
  return apiFetch<SavedJobsResult>("/api/v1/jobs/saved");
}

export function saveJob(jobId: string, input: { status?: TrackerStatus; note?: string | null } = {}) {
  return apiFetch<{ status: TrackerStatus; note: string | null; appliedAt: string | null; updatedAt: string }>(
    `/api/v1/jobs/${encodeURIComponent(jobId)}/saved`,
    { method: "PUT", body: JSON.stringify(input) },
  );
}

export function unsaveJob(jobId: string) {
  return apiFetch<{ removed: true }>(`/api/v1/jobs/${encodeURIComponent(jobId)}/saved`, { method: "DELETE" });
}

// ── Cover letters

export interface CoverLetter {
  id: string;
  /** The listed job it's for; null for a job they pasted (see jobTitle, companyName). */
  jobId: string | null;
  /** A pasted job's title and company, when given. */
  jobTitle: string | null;
  companyName: string | null;
  cvDocumentId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

/** A cover letter in the list of all of them: with the listed job it's for (null for a pasted job). */
export interface CoverLetterWithJob extends CoverLetter {
  job: { id: string; title: string; companyName: string } | null;
}

/** What a letter is for, as one line: "Designer at Acme", or what was given for a pasted job. */
export function letterTarget(letter: CoverLetter & { job?: { title: string; companyName: string } | null }): { title: string; company: string } {
  return {
    title: letter.job?.title ?? letter.jobTitle ?? "A job you pasted",
    company: letter.job?.companyName ?? letter.companyName ?? "",
  };
}

/** Every cover letter of the user's, newest first. */
export function listAllCoverLetters() {
  return apiFetch<CoverLetterWithJob[]>("/api/v1/cover-letters");
}

export interface MatchingResumeResult {
  cvDocumentId: string;
  title: string;
  targetTitles: string[];
  firstName: string | null;
  lastName: string | null;
  matches: MatchesState;
}

/**
 * Upload a resume for job matching: it's read, saved as a resume, and made
 * the one matching uses (not charged as a free AI resume). `surface` is where
 * it was added: the public quick start ("try") or onboarding ("dashboard").
 */
export function addMatchingResume(file: File, surface: "try" | "dashboard") {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<MatchingResumeResult>(`/api/v1/jobs/resume?surface=${surface}`, { method: "POST", body });
}

export function listCoverLetters(jobId: string) {
  return apiFetch<CoverLetter[]>(`/api/v1/jobs/${encodeURIComponent(jobId)}/cover-letters`);
}

export function createCoverLetter(jobId: string, input: { cvDocumentId?: string | null; notes?: string }) {
  return apiFetch<CoverLetter>(`/api/v1/jobs/${encodeURIComponent(jobId)}/cover-letters`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** A cover letter for a job that isn't listed here: the posting, pasted. */
export function createPastedCoverLetter(input: { jobDescription: string; jobTitle?: string; companyName?: string; cvDocumentId?: string | null; notes?: string }) {
  return apiFetch<CoverLetter>("/api/v1/cover-letters", { method: "POST", body: JSON.stringify(input) });
}

/** A resume tailored for a job from its page. `locked`: pay-per-CV, not paid for yet. */
export interface JobResume {
  id: string;
  title: string | null;
  templateId: string;
  score: number | null;
  updatedAt: string;
  locked: boolean;
}

/** What they've written for a job: resumes tailored for it, and cover letters. */
export function getJobDocuments(jobId: string) {
  return apiFetch<{ resumes: JobResume[]; coverLetters: CoverLetter[] }>(`/api/v1/jobs/${encodeURIComponent(jobId)}/mine`);
}

/** Records that a resume was tailored for this job (and names it after the job). */
export function linkTailoredResume(jobId: string, cvDocumentId: string) {
  return apiFetch<{ linked: true }>(`/api/v1/jobs/${encodeURIComponent(jobId)}/tailored`, { method: "POST", body: JSON.stringify({ cvDocumentId }) });
}

export function updateCoverLetter(id: string, content: string) {
  return apiFetch<CoverLetter>(`/api/v1/cover-letters/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ content }),
  });
}

export function deleteCoverLetter(id: string) {
  return apiFetch<{ removed: true }>(`/api/v1/cover-letters/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// Not through apiFetch: the body is a PDF, not JSON.
export async function downloadCoverLetterPdf(id: string): Promise<Blob> {
  const res = await authedFetch(`/api/v1/cover-letters/${encodeURIComponent(id)}/pdf`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.error?.code ?? "DOWNLOAD_FAILED", body?.error?.message ?? "Could not download the PDF");
  }
  return res.blob();
}
