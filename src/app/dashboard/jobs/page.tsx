"use client";

import { Suspense } from "react";
import { JobsWorkspace } from "@/components/jobs/JobsWorkspace";

export default function JobsPage() {
  // The workspace reads its tab and selected job from the URL.
  return (
    <Suspense fallback={null}>
      <JobsWorkspace />
    </Suspense>
  );
}
