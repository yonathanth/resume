import type { MetadataRoute } from "next";
import { API_URL, siteUrl } from "@/lib/site";

// Every open job's page, for search (/jobs/sitemap/<n>.xml). Split into
// pages the backend sizes under Google's 50,000-per-sitemap limit; robots.txt
// lists them all (see jobSitemapCount).
export const revalidate = 3600;

interface SitemapPage {
  items: { id: string; updatedAt: string }[];
  total: number;
  pages: number;
}

async function fetchPage(page: number): Promise<SitemapPage | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1/jobs/sitemap?page=${page}`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    return ((await res.json()) as { data?: SitemapPage }).data ?? null;
  } catch {
    return null;
  }
}

/** How many job sitemaps there are (at least one, even if the backend is down). */
export async function jobSitemapCount(): Promise<number> {
  return (await fetchPage(0))?.pages ?? 1;
}

export async function generateSitemaps() {
  const count = await jobSitemapCount();
  return Array.from({ length: count }, (_, id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const page = Number(await props.id) || 0;
  const data = await fetchPage(page);
  return (data?.items ?? []).map((job) => ({
    url: siteUrl(`/jobs/${job.id}`),
    lastModified: new Date(job.updatedAt),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));
}
