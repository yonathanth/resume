import { Suspense } from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { PublicJobs } from "@/components/jobs/PublicJobs";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Jobs in the US, Canada, the UK and Europe",
  description:
    "Search thousands of open jobs straight from employers' career pages. Sign up free to see which ones fit your resume, and get a tailored resume and cover letter for each.",
  path: "/jobs",
});

// The job search as an app: the list and the selected job side by side, under the site's bar.
export default function JobsPage() {
  return (
    <div className="flex h-dvh flex-col bg-[#fbfbfb] font-sans text-neutral-900">
      <Navbar />
      <main className="flex min-h-0 flex-1 flex-col pt-20 sm:pt-24">
        <Suspense fallback={null}>
          <PublicJobs />
        </Suspense>
      </main>
    </div>
  );
}
