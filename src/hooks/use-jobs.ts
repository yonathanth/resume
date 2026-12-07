"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasSession } from "@/lib/api";
import {
  createCoverLetter,
  createPastedCoverLetter,
  deleteCoverLetter,
  getJobDocuments,
  getJob,
  getJobFit,
  getJobPreferences,
  listAllCoverLetters,
  listCoverLetters,
  listJobMatches,
  listMetros,
  listSavedJobs,
  refreshJobMatches,
  saveJob,
  saveJobPreferences,
  searchJobs,
  unsaveJob,
  updateCoverLetter,
  type JobPreferences,
  type JobSearchParams,
  type MatchesPage,
  type TrackerStatus,
} from "@/lib/jobs-api";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { SUBSCRIPTION_STATUS_QUERY_KEY } from "@/hooks/use-subscription";

export const JOB_PREFERENCES_KEY = ["jobs", "preferences"] as const;
export const JOB_MATCHES_KEY = ["jobs", "matches"] as const;
export const SAVED_JOBS_KEY = ["jobs", "saved"] as const;
const jobKey = (id: string) => ["jobs", "job", id] as const;
const fitKey = (id: string) => ["jobs", "fit", id] as const;
/** Every cover letter (the Builder's documents, All documents); the per-job lists sit under it. */
export const ALL_LETTERS_KEY = ["jobs", "cover-letters"] as const;
const lettersKey = (id: string) => [...ALL_LETTERS_KEY, id] as const;
// Under the letters key, so writing or editing a letter refreshes it too.
export const jobDocumentsKey = (id: string) => [...ALL_LETTERS_KEY, "mine", id] as const;

/** Signed in, on the client: the account-only queries can run. */
function useSignedIn() {
  const mounted = useHasMounted();
  return mounted && hasSession();
}

export function useJobSearch(params: JobSearchParams) {
  return useQuery({
    queryKey: ["jobs", "search", params],
    queryFn: () => searchJobs(params),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useJob(id: string | null) {
  return useQuery({
    queryKey: jobKey(id ?? ""),
    queryFn: () => getJob(id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

/** The cities job preferences can narrow matches to (a fixed list). */
export function useMetros() {
  return useQuery({ queryKey: ["jobs", "metros"], queryFn: listMetros, staleTime: Infinity, gcTime: Infinity });
}

export function useJobPreferences() {
  const signedIn = useSignedIn();
  return useQuery({ queryKey: JOB_PREFERENCES_KEY, queryFn: getJobPreferences, enabled: signedIn });
}

export function useSaveJobPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (prefs: JobPreferences) => saveJobPreferences(prefs),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: JOB_PREFERENCES_KEY });
      queryClient.invalidateQueries({ queryKey: JOB_MATCHES_KEY });
    },
  });
}

export function useJobMatches(page: number, pageSize = 20) {
  const signedIn = useSignedIn();
  return useQuery({
    queryKey: [...JOB_MATCHES_KEY, page, pageSize],
    queryFn: () => listJobMatches(page, pageSize),
    enabled: signedIn,
    placeholderData: keepPreviousData,
  });
}

export function useRefreshMatches() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshJobMatches,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: JOB_MATCHES_KEY });
      queryClient.invalidateQueries({ queryKey: JOB_PREFERENCES_KEY });
      // A new profile means new fit analyses.
      queryClient.removeQueries({ queryKey: ["jobs", "fit"] });
    },
  });
}

/** How well a job fits the user. Off until `enabled` (signed in, with a profile). */
export function useJobFit(jobId: string | null, enabled: boolean) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: fitKey(jobId ?? ""),
    queryFn: async () => {
      const fit = await getJobFit(jobId as string);
      // The full analysis read the whole posting and its score is now the
      // match's score: show the same number in the list (in place, so the
      // list doesn't reorder under them).
      queryClient.setQueriesData<MatchesPage>({ queryKey: JOB_MATCHES_KEY }, (page) =>
        page ? { ...page, items: page.items.map((m) => (m.job.id === fit.jobId && m.score !== null ? { ...m, score: fit.score } : m)) } : page,
      );
      return fit;
    },
    enabled: Boolean(jobId) && enabled,
    staleTime: Infinity,
    // A 402 (Pro) or 409 (no profile) is an answer, not a hiccup.
    retry: false,
  });
}

export function useSavedJobs() {
  const signedIn = useSignedIn();
  return useQuery({ queryKey: SAVED_JOBS_KEY, queryFn: listSavedJobs, enabled: signedIn });
}

export function useSaveJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ jobId, status, note }: { jobId: string; status?: TrackerStatus; note?: string | null }) => saveJob(jobId, { status, note }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_JOBS_KEY }),
  });
}

export function useUnsaveJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) => unsaveJob(jobId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_JOBS_KEY }),
  });
}

/** Every cover letter of theirs, newest first, with the job each is for. */
export function useAllCoverLetters() {
  const signedIn = useSignedIn();
  return useQuery({ queryKey: [...ALL_LETTERS_KEY, "all"], queryFn: listAllCoverLetters, enabled: signedIn });
}

export function useCoverLetters(jobId: string | null, enabled = true) {
  return useQuery({
    queryKey: lettersKey(jobId ?? ""),
    queryFn: () => listCoverLetters(jobId as string),
    enabled: Boolean(jobId) && enabled,
  });
}

// A new letter may have been Free's free one: the plan status says whether it's still there.
const afterNewLetter = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ALL_LETTERS_KEY }),
    queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_STATUS_QUERY_KEY }),
  ]);

export function useCreateCoverLetter(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { cvDocumentId?: string | null; notes?: string }) => createCoverLetter(jobId, input),
    onSuccess: () => afterNewLetter(queryClient),
  });
}

/** A cover letter for a job pasted from elsewhere. */
export function useCreatePastedCoverLetter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPastedCoverLetter,
    onSuccess: () => afterNewLetter(queryClient),
  });
}

/** What they've written for this job: tailored resumes and cover letters (signed in only). */
export function useJobDocuments(jobId: string, enabled: boolean) {
  return useQuery({ queryKey: jobDocumentsKey(jobId), queryFn: () => getJobDocuments(jobId), enabled });
}

export function useUpdateCoverLetter(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => updateCoverLetter(id, content),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ALL_LETTERS_KEY }),
  });
}

export function useDeleteCoverLetter(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCoverLetter(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ALL_LETTERS_KEY }),
  });
}
