import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { jobSitemapCount } from "./jobs/sitemap";

export const revalidate = 3600;

// Crawl the public pages; keep the app, the admin and account/token pages out.
// /go links stay crawlable on purpose: link-preview bots (X's among them)
// respect robots.txt, and those pages say noindex themselves.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const jobSitemaps = await jobSitemapCount();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/admin",
          "/auth/",
          "/payment/",
          "/verify-email",
          "/reset-password",
          "/forgot-password",
          "/unsubscribe",
          "/dev/",
        ],
      },
    ],
    // The site's pages, then every open job's page (app/jobs/sitemap.ts).
    sitemap: [`${SITE.url}/sitemap.xml`, ...Array.from({ length: jobSitemaps }, (_, i) => `${SITE.url}/jobs/sitemap/${i}.xml`)],
    host: SITE.url,
  };
}
