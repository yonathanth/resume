import { API_URL } from "@/lib/site";
import type { JobDetail } from "@/lib/jobs-api";

/**
 * One public job, fetched on the server (the job page's metadata, body and
 * share image), cached for an hour. Null when the id isn't a job's or the
 * backend can't be reached.
 */
export async function fetchPublicJob(id: string): Promise<JobDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const res = await fetch(`${API_URL}/api/v1/jobs/${id}`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    return ((await res.json()) as { data?: JobDetail }).data ?? null;
  } catch {
    return null;
  }
}
