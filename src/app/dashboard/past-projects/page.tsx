"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PastProjectsView } from "@/components/dashboard/PastProjectsView";
import { useDashboard } from "@/components/dashboard/DashboardContext";

// All documents: every resume and cover letter, with search and sorting.
// Not in the sidebar; the Builder's "See all" opens it (?tab=letters for the
// cover letters). The URL stays /past-projects so old links keep working.
function AllDocuments() {
  const params = useSearchParams();
  const {
    drafts,
    isLoadingDrafts,
    handleOpenDraftInEditor,
    handleDuplicateDraft,
    handleDeleteDraft,
    handleNewResume,
    handleUseTemplate,
  } = useDashboard();

  return (
    <PastProjectsView
      drafts={drafts}
      isLoading={isLoadingDrafts}
      onOpenDraft={handleOpenDraftInEditor}
      onDuplicateDraft={handleDuplicateDraft}
      onDeleteDraft={handleDeleteDraft}
      onNewResume={handleNewResume}
      onUseTemplate={handleUseTemplate}
      initialTab={params.get("tab") === "letters" ? "letters" : "resumes"}
    />
  );
}

export default function PastProjectsPage() {
  return (
    <Suspense fallback={null}>
      <AllDocuments />
    </Suspense>
  );
}
