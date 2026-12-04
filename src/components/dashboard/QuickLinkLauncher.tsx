"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCvTemplates } from "@/hooks/use-cv-templates";
import { consumeQuickIntent, peekQuickIntent, postAuthPath } from "@/lib/quick-links";
import { useDashboard } from "./DashboardContext";
import { useStartProCheckout, useStartPurchase } from "@/hooks/use-subscription";
import { useSaveJob } from "@/hooks/use-jobs";
import { CenteredSpinner } from "@/components/CenteredSpinner";
import type { TemplateId } from "./create-flow/types";

/**
 * Finishes what someone came in to do (lib/quick-links), once they're in the
 * dashboard: straight away when they were already signed in, or right after
 * they sign up or log in. Opens a resume flow, saves the job they clicked
 * Save on, takes them to the page they were headed for, or starts checkout
 * for the plan they picked. Without one it does nothing: no one is moved
 * off the page they opened.
 *
 * Most intents wait for `ready` (no onboarding or welcome over the page) so
 * they open on a clear screen. A picked plan only waits for `signedIn`: they
 * clearly chose to pay, so checkout comes first, and onboarding is there when
 * they come back.
 */
export function QuickLinkLauncher({ ready, signedIn }: { ready: boolean; signedIn: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { handleNewResume, handleUseTemplate, openFlow } = useDashboard();
  const { data: templates, isError: templatesFailed } = useCvTemplates();
  const checkout = useStartProCheckout();
  const purchase = useStartPurchase();
  const { mutate: startCheckout } = checkout;
  const { mutate: startPurchase } = purchase;
  const { mutate: saveJob } = useSaveJob();
  const launched = useRef(false);

  useEffect(() => {
    if (launched.current) return;
    const pending = peekQuickIntent();
    const paying = pending?.kind === "checkout" || pending?.kind === "lifetime";
    if (!(paying ? signedIn : ready)) return;
    // Nothing was asked for: stay on the page they're on. (An unfinished flow
    // comes back through its own URL, e.g. the return from checkout, never by
    // pulling someone off the page they opened.)
    if (!pending) return;
    // A template link needs the list, to check the template is one we offer.
    if (pending.kind === "template" && !templates && !templatesFailed) return;

    launched.current = true;
    const intent = consumeQuickIntent();
    if (!intent) return;
    const goTo = (path: string) => {
      if (`${pathname}${window.location.search}` !== path) router.push(path);
    };
    // Checkout couldn't start (e.g. already on that plan): the plans page, to pick again.
    const checkoutFailed = () => router.push("/dashboard/upgrade");
    switch (intent.kind) {
      case "create":
        handleNewResume();
        break;
      case "tailor":
      case "improve":
        openFlow(intent.kind);
        break;
      case "template":
        // A template that isn't offered (unknown, or hidden) still starts a resume, just without it.
        if (templates?.some((t) => t.id === intent.templateId)) handleUseTemplate(intent.templateId as TemplateId);
        else handleNewResume();
        break;
      case "pro":
        goTo("/dashboard/upgrade");
        break;
      case "checkout":
        startCheckout({ tier: intent.tier, period: intent.period }, { onError: checkoutFailed });
        break;
      case "lifetime":
        startPurchase({ product: "plus_lifetime" }, { onError: checkoutFailed });
        break;
      case "job":
        // Already there after sign-in (postAuthPath); this covers arriving signed in.
        goTo(postAuthPath(intent));
        // Free's saved-jobs cap is shown on the job if this fails; nothing to undo.
        if (intent.save) saveJob({ jobId: intent.jobId, status: "saved" });
        break;
      case "open":
        goTo(intent.path);
        break;
    }
  }, [ready, signedIn, pathname, templates, templatesFailed, handleNewResume, handleUseTemplate, openFlow, router, startCheckout, startPurchase, saveJob]);

  // Shown while checkout starts (and as the page leaves for it), so the
  // dashboard doesn't flash up on the way to paying.
  const toCheckout = checkout.isPending || checkout.isSuccess || purchase.isPending || purchase.isSuccess;
  if (!toCheckout) return null;
  return (
    <div className="fixed inset-0 z-[90] bg-[#fbfbfb]/95 backdrop-blur-sm">
      <CenteredSpinner label="Taking you to checkout…" className="h-full w-full" />
    </div>
  );
}
