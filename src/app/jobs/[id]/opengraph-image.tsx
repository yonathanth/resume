import { OG_CONTENT_TYPE, OG_SIZE, jobOgCard, ogCard } from "@/lib/og/card";
import { PAGE_CARDS } from "@/lib/og/pages";
import { fetchPublicJob } from "@/lib/jobs-server";
import { EMPLOYMENT_LABEL, WORKPLACE_LABEL, salaryText, shortLocation } from "@/components/jobs/job-format";

// A job's share image: what a link to it shows when it's shared or sent in an
// alert. The employer, the role and its facts, and "How you fit" beside it.
// A job that can't be found gets the jobs page's card.
export const alt = "A job on gomoxie, and how well your resume fits it";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await fetchPublicJob(id);
  if (!job) return ogCard(PAGE_CARDS.jobs);
  const location = shortLocation(job.locationText, 2);
  // The job's facts as chips, without repeating the location (some boards put "Remote" or "Hybrid" there).
  const facts = [WORKPLACE_LABEL[job.workplaceType], job.employmentType ? EMPLOYMENT_LABEL[job.employmentType] : "", salaryText(job) ?? ""].filter(
    (fact) => fact && fact.toLowerCase() !== location?.toLowerCase()
  );
  return jobOgCard({
    title: job.title,
    companyName: job.companyName,
    location,
    facts,
    closed: Boolean(job.closedAt),
  });
}
