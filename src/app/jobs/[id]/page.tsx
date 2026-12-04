import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { PublicJobPage } from "@/components/jobs/PublicJobs";
import { pageMetadata } from "@/lib/metadata";
import { API_URL } from "@/lib/site";
import type { JobDetail } from "@/lib/jobs-api";

// One job on its own page (/jobs/<id>): what alert emails and shared links
// open. Server-rendered metadata and JobPosting structured data for search;
// the page itself is the same job view as in the app.

export const revalidate = 3600;

async function fetchJob(id: string): Promise<JobDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const res = await fetch(`${API_URL}/api/v1/jobs/${id}`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    return ((await res.json()) as { data?: JobDetail }).data ?? null;
  } catch {
    return null;
  }
}

const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const job = await fetchJob(id);
  if (!job) return { title: "Job not found", robots: { index: false, follow: true } };
  const meta = pageMetadata({
    title: `${job.title} at ${job.companyName}`,
    description: `${job.title} at ${job.companyName}${job.locationText ? ` in ${job.locationText}` : ""}. ${plain(job.descriptionHtml).slice(0, 140)}...`,
    path: `/jobs/${job.id}`,
  });
  // A job the employer took down stays viewable (alert emails link to it) but leaves search.
  return job.closedAt ? { ...meta, robots: { index: false, follow: true } } : meta;
}

/** Real countries among the job's codes (not "EU" or "WW", which aren't ISO countries). */
const countriesOf = (codes: string[] | undefined) => (codes ?? []).filter((c) => /^[A-Z]{2}$/.test(c) && c !== "EU" && c !== "WW");

const EMPLOYMENT_SCHEMA: Record<string, string> = { full_time: "FULL_TIME", part_time: "PART_TIME", contract: "CONTRACTOR", internship: "INTERN", temporary: "TEMPORARY" };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await fetchJob(id);
  if (!job) notFound();

  // Google's JobPosting: only while the job is open. Google wants a country
  // on the location, and for remote jobs the countries applicants may live in.
  const countries = countriesOf(job.countryCodes);
  const posting = job.closedAt
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        title: job.title,
        description: job.descriptionHtml,
        datePosted: (job.postedAt ?? job.firstSeenAt).slice(0, 10),
        hiringOrganization: { "@type": "Organization", name: job.companyName },
        identifier: { "@type": "PropertyValue", name: job.companyName, value: job.id },
        ...(job.employmentType ? { employmentType: EMPLOYMENT_SCHEMA[job.employmentType] } : {}),
        ...(job.workplaceType === "remote"
          ? {
              jobLocationType: "TELECOMMUTE",
              ...(countries.length ? { applicantLocationRequirements: countries.map((name) => ({ "@type": "Country", name })) } : {}),
            }
          : {}),
        ...(job.locationText || countries.length
          ? {
              jobLocation: {
                "@type": "Place",
                address: {
                  "@type": "PostalAddress",
                  ...(job.locationText ? { addressLocality: job.locationText.split(" · ")[0] } : {}),
                  ...(countries[0] ? { addressCountry: countries[0] } : {}),
                },
              },
            }
          : {}),
        ...(job.salaryMin || job.salaryMax
          ? {
              baseSalary: {
                "@type": "MonetaryAmount",
                currency: job.salaryCurrency ?? "USD",
                value: { "@type": "QuantitativeValue", minValue: job.salaryMin ?? undefined, maxValue: job.salaryMax ?? undefined, unitText: (job.salaryPeriod ?? "year").toUpperCase() },
              },
            }
          : {}),
        directApply: false,
      };

  return (
    <div className="flex min-h-screen flex-col bg-[#fbfbfb] font-sans text-neutral-900">
      {posting && <JsonLd data={posting} />}
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-20 pt-24 sm:px-6 sm:pt-28">
        <Link href="/jobs" className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-neutral-600 hover:text-neutral-900">
          <ArrowLeft className="h-4 w-4" /> All jobs
        </Link>
        <div className="rounded-2xl border border-neutral-200 bg-white">
          <PublicJobPage jobId={job.id} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
