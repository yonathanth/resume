"use client";

import { isPaidPlan } from "@/lib/api";
import React, { Suspense, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DashboardSidebar, DashboardTab } from "@/components/dashboard/DashboardSidebar";
import { DashboardProvider, useDashboard } from "@/components/dashboard/DashboardContext";
import { CvEditorWorkspace } from "@/components/dashboard/create-flow/CvEditorWorkspace";
import { useRefreshSubscriptionStatus, useSubscriptionStatus } from "@/hooks/use-subscription";
import { useMe } from "@/hooks/use-auth";
import { OnboardingModal } from "@/components/dashboard/OnboardingModal";
import { MoxieMoment } from "@/components/moxie";
import { AuthGuard } from "@/components/AuthGuard";
import { DashboardTopBar } from "@/components/dashboard/DashboardTopBar";
import { QuickTour } from "@/components/dashboard/QuickTour";
import { QuickLinkLauncher } from "@/components/dashboard/QuickLinkLauncher";
import { PlatformBanner } from "@/components/dashboard/PlatformBanner";
import { TourOffer } from "@/components/dashboard/TourOffer";
import { CvRatingHost } from "@/components/dashboard/feedback/CvRatingHost";
import { notifyCvDownloaded, notifyLeftEditor } from "@/lib/cv-rating";
import { clearTryHandoff, peekTryHandoff } from "@/lib/try-handoff";
import { peekQuickIntent } from "@/lib/quick-links";
import { latestFlowDraft } from "@/lib/flow-drafts";
import { track } from "@/lib/analytics";
import { BUILDER_PATH } from "@/lib/flow-url";

/**
 * Back from Google in the middle of a /try flow (see lib/try-handoff): the
 * onboarding questions wait until that flow is done, since the resume answers
 * most of them. Only while there's a flow to go back to — otherwise the
 * handoff is dropped and onboarding shows as usual.
 */
function initialOnboardingDeferral(): boolean {
  if (!peekTryHandoff()) return false;
  if (peekQuickIntent() || latestFlowDraft()) return true;
  clearTryHandoff();
  return false;
}

// The sidebar's pages, listed in the top bar's menu on small screens.
const MOBILE_NAV_ITEMS: { href: string; label: string }[] = [
  { href: "/dashboard", label: "Home" },
  { href: "/dashboard/jobs", label: "Jobs" },
  { href: "/dashboard/tracker", label: "Tracker" },
  { href: BUILDER_PATH, label: "The Builder" },
  { href: "/dashboard/career-profiles", label: "Career Profiles" },
  { href: "/dashboard/templates", label: "Templates" },
];

// Each page's title, shown only in the top bar.
const PAGE_TITLES: Record<DashboardTab, string> = {
  home: "Home",
  jobs: "Jobs",
  tracker: "Application Tracker",
  builder: "The Builder",
  "career-profiles": "Career Profiles",
  "past-projects": "All documents",
  templates: "Templates",
  settings: "Account Settings",
  help: "Help",
  upgrade: "Upgrade",
};
const TAB_HREFS: Record<DashboardTab, string> = {
  home: "/dashboard",
  jobs: "/dashboard/jobs",
  tracker: "/dashboard/tracker",
  builder: BUILDER_PATH,
  "career-profiles": "/dashboard/career-profiles",
  "past-projects": "/dashboard/past-projects",
  templates: "/dashboard/templates",
  settings: "/dashboard/settings",
  help: "/dashboard/help",
  upgrade: "/dashboard/upgrade",
};

function EditorOverlay() {
  const { activeEditingCv, setActiveEditingCv, updateDraftFromSavedCv } = useDashboard();
  const refreshSubscriptionStatus = useRefreshSubscriptionStatus();
  if (!activeEditingCv) return null;

  return (
    <CvEditorWorkspace
      initialData={activeEditingCv}
      onBack={() => {
        notifyLeftEditor(activeEditingCv.id ?? null);
        setActiveEditingCv(null);
      }}
      onDownloaded={notifyCvDownloaded}
      onSave={(savedCv) => {
        notifyLeftEditor(savedCv.id ?? null);
        // Same helper the dedicated editor route and BuilderView use — it
        // pairs the optimistic draft patch with a CV_DRAFTS_QUERY_KEY
        // invalidation, so the dashboard's list reflects the real saved
        // state once that refetch resolves, not just the local guess.
        updateDraftFromSavedCv(savedCv);
        // A generation may have just spent a free tab use — refresh so the
        // dashboard's Pro/free-usage state isn't left stale.
        refreshSubscriptionStatus();
        setActiveEditingCv(null);
      }}
    />
  );
}

function DashboardChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeEditingCv } = useDashboard();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  // Rendered only on the client (under AuthGuard), so sessionStorage can be read up front.
  const [deferredForTry] = useState(initialOnboardingDeferral);
  // The resume rating is deciding whether to ask, or asking: other prompts wait.
  const [ratingBusy, setRatingBusy] = useState(false);
  // Set when someone finishes onboarding: Moxie welcomes them by name.
  const [welcome, setWelcome] = useState<string | null>(null);
  const { data: subscription } = useSubscriptionStatus();
  const isPro = isPaidPlan(subscription);
  const { data: me, isError: meFailed } = useMe();
  // Ends when the /try flow closes or finishes (they clear the handoff).
  const onboardingDeferred = deferredForTry && peekTryHandoff() !== null;
  const needsOnboarding = Boolean(me) && me?.onboardingCompleted === false && !onboardingDeferred;

  // Home is /dashboard itself; anything else not listed (the editor) belongs to the Builder.
  const activeTab: DashboardTab = pathname === "/dashboard"
    ? "home"
    : pathname.startsWith("/dashboard/jobs")
    ? "jobs"
    : pathname.startsWith("/dashboard/tracker")
      ? "tracker"
    : pathname.startsWith("/dashboard/career-profiles")
    ? "career-profiles"
    : pathname.startsWith("/dashboard/past-projects")
      ? "past-projects"
      : pathname.startsWith("/dashboard/templates")
        ? "templates"
        : pathname.startsWith("/dashboard/settings")
          ? "settings"
          : pathname.startsWith("/dashboard/help")
            ? "help"
            : pathname.startsWith("/dashboard/upgrade")
              ? "upgrade"
              : "builder";

  // While editing a resume just generated by a create/tailor/enhance flow, the
  // editor takes over the full viewport as an overlay — hoisted here so it
  // works no matter which page triggered it.
  // "How did your resume turn out?" — after a download, and on leaving the editor (on every page, the editor included).
  const ratingHost = <CvRatingHost onBusyChange={setRatingBusy} />;

  // Until the account has loaded, show only the page's background: the
  // dashboard would otherwise flash before the first-run questions appear.
  if (!me && !meFailed) return <div className="h-screen w-full bg-[#fbfbfb]" aria-busy="true" />;

  if (activeEditingCv) {
    return (
      <>
        <EditorOverlay />
        {ratingHost}
      </>
    );
  }

  // The dedicated resume editor page (/dashboard/editor/[id], reached via any
  // "Edit" action) also takes over the full viewport — it renders its own
  // header/layout, so skip the sidebar chrome here rather than nesting it.
  if (pathname.startsWith("/dashboard/editor/")) {
    return (
      <>
        {children}
        {ratingHost}
      </>
    );
  }

  return (
    <div className="h-screen w-full overflow-hidden bg-[#fbfbfb] text-neutral-900 flex font-sans antialiased relative">
      {/* Desktop Sidebar (Collapsible & Expandable, Fixed in Viewport) */}
      <div className="hidden md:block shrink-0 h-full z-30">
        <DashboardSidebar
          // All documents isn't in the sidebar: it's the Builder's full list, so the Builder stays lit.
          activeTab={activeTab === "past-projects" ? "builder" : activeTab}
          isExpanded={isSidebarExpanded}
          onToggleExpanded={() => setIsSidebarExpanded(!isSidebarExpanded)}
        />
      </div>

      {/* Main Content Area (Independent scroll while sidebar remains fixed) */}
      <div className="flex-1 min-w-0 h-full flex flex-col">
        <DashboardTopBar
          title={PAGE_TITLES[activeTab]}
          onStartTour={() => {
            // The tour starts with the Builder's cards, so it runs there.
            if (pathname !== BUILDER_PATH) router.push(BUILDER_PATH);
            track("tour_started", { from: "menu" });
            setTourOpen(true);
          }}
          mobileNavItems={MOBILE_NAV_ITEMS}
          activeHref={TAB_HREFS[activeTab === "past-projects" ? "builder" : activeTab]}
          isPro={isPro}
        />
        <PlatformBanner />
        {/* Main content scrolls on its own; the sidebar and top bar stay put. */}
        <main className="flex-1 min-h-0 overflow-y-auto">{children}</main>
      </div>

      {tourOpen && <QuickTour onClose={() => setTourOpen(false)} onFinished={(steps) => track("tour_finished", { steps })} />}

      {/* First-run questions for a brand-new account. `=== false` so an older
          API that doesn't send the flag never shows it. */}
      {me && needsOnboarding && <OnboardingModal me={me} onFinished={(firstName) => setWelcome(firstName)} />}
      {/* What a quick link (/go/...) or onboarding asked for, once nothing else is over the page. */}
      <QuickLinkLauncher ready={Boolean(me) && !needsOnboarding && welcome === null && !activeEditingCv} signedIn={Boolean(me)} />
      {/* After the first resume, a one-time offer of the tour — on the Builder, with nothing open over it. */}
      <Suspense fallback={null}>
        <TourOffer
          ready={Boolean(me) && !needsOnboarding && welcome === null && !tourOpen && !ratingBusy && pathname === BUILDER_PATH}
          onStartTour={() => setTourOpen(true)}
        />
      </Suspense>
      {ratingHost}
      {welcome !== null && (
        <MoxieMoment
          animation="onboarded"
          message={welcome ? `Welcome aboard, ${welcome}!` : "Welcome aboard!"}
          onDone={() => setWelcome(null)}
        />
      )}
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <DashboardProvider>
        <DashboardChrome>{children}</DashboardChrome>
      </DashboardProvider>
    </AuthGuard>
  );
}
