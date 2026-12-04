"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { confirmCheckoutReturn, getCvDocument, getSubscriptionStatus, planTier } from "@/lib/api";
import {
  clearPendingPurchase,
  markPaidReturn,
  pendingPurchaseDestination,
  readPendingPurchase,
  type PendingPurchase,
} from "@/lib/payment-session";
import { useRefreshSubscriptionStatus } from "@/hooks/use-subscription";
import { PAYMENT_CONFIRMED_REDIRECT_MS, PaymentReturnView, type PaymentReturnState } from "@/components/PaymentReturnView";

const POLL_INTERVAL_MS = 1500;
const MAX_POLLS = 6; // ~9s before giving up and sending the user on anyway

// Dodo adds the payment's outcome to the return URL (?status=succeeded |
// failed | cancelled | ...). Read once on the client; null while prerendering.
const subscribeNever = () => () => {};
const readOutcome = () => new URLSearchParams(window.location.search).get("status");

// This is DODO_CHECKOUT_RETURN_URL's target — Dodo lands the browser here
// after checkout regardless of outcome. It never assumes success itself:
// the backend/webhook is the sole source of truth for subscription state, so
// this polls GET /api/v1/subscriptions/status until it reflects Pro access
// (or gives up and sends the user on anyway — the dashboard will pick up the
// real status as soon as the webhook lands).
export default function DodoReturnPage() {
  const router = useRouter();
  const refreshStatus = useRefreshSubscriptionStatus();
  const [state, setState] = useState<PaymentReturnState>("pending");
  const outcome = useSyncExternalStore(subscribeNever, readOutcome, () => null);
  const failed = outcome === "failed" || outcome === "cancelled";
  // Only decides which animation plays once it's confirmed (the "pending" view is the same for every kind).
  const [{ isCvUnlock, downloadsCv }] = useState(() => {
    const pending = typeof window !== "undefined" ? readPendingPurchase() : null;
    return { isCvUnlock: pending?.kind === "unlock", downloadsCv: pending?.kind === "unlock" || Boolean(pending?.downloadCvId) };
  });

  useEffect(() => {
    // No ref-based "already started" guard here — that would break React
    // Strict Mode's dev-only mount->cleanup->mount replay: the throwaway
    // first invocation would set the guard and get torn down (cancelled)
    // by the cleanup, and the real second invocation would then see the
    // guard already set and never start a loop at all, leaving the page
    // stuck on "pending" forever. Each effect invocation gets its own
    // `cancelled` closure instead, so the replay's cleanup only cancels
    // that invocation's own (throwaway) loop.
    let cancelled = false;

    // What the checkout was for (saved before leaving for Dodo).
    const pending: PendingPurchase | null = readPendingPurchase();
    // Back to where the checkout started (see pendingPurchaseDestination):
    // a resume being downloaded opens in its editor and downloads once paid.
    const goToDashboard = (delayMs: number, confirmed: boolean) => {
      setTimeout(() => {
        if (!cancelled) {
          clearPendingPurchase();
          // A plan is active now: the flow the paywall stopped carries on by itself.
          if (confirmed && pending?.kind !== "unlock") markPaidReturn();
          router.replace(pendingPurchaseDestination(pending, confirmed ? "confirmed" : "unconfirmed"));
        }
      }, delayMs);
    };

    // A failed or abandoned payment needs no polling: send them back to try again.
    if (failed) {
      setTimeout(() => {
        if (!cancelled) {
          clearPendingPurchase();
          router.replace(pendingPurchaseDestination(pending, "failed"));
        }
      }, 3500);
      return () => {
        cancelled = true;
      };
    }

    const isDone = async (): Promise<boolean> => {
      if (pending?.kind === "unlock") return Boolean((await getCvDocument(pending.cvDocumentId)).unlockedAt);
      const status = await getSubscriptionStatus();
      if (pending?.kind === "lifetime") return Boolean(status.hasLifetime);
      const tier = planTier(status);
      if (pending?.kind === "plan" && pending.tier === "pro") return tier === "pro";
      return tier !== "free";
    };

    const poll = async () => {
      // First, have the backend read this checkout from Dodo and apply it, so
      // the plan doesn't depend on the webhook arriving (it never reaches a
      // local backend). The polling below still covers a slow Dodo.
      const params = new URLSearchParams(window.location.search);
      const subscriptionId = params.get("subscription_id") ?? undefined;
      const paymentId = params.get("payment_id") ?? undefined;
      if (subscriptionId || paymentId) await confirmCheckoutReturn({ subscriptionId, paymentId }).catch(() => undefined);

      for (let attempt = 0; attempt < MAX_POLLS && !cancelled; attempt++) {
        try {
          if (await isDone()) {
            if (cancelled) return;
            setState("confirmed");
            refreshStatus();
            goToDashboard(PAYMENT_CONFIRMED_REDIRECT_MS, true);
            return;
          }
        } catch {
          // A transient failure here shouldn't block the user — just keep polling.
        }
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }
      if (cancelled) return;
      setState("timeout");
      refreshStatus();
      goToDashboard(1500, false);
    };

    poll();
    return () => {
      cancelled = true;
    };
  }, [router, refreshStatus, failed]);

  return <PaymentReturnView state={failed ? "failed" : state} kind={isCvUnlock ? "cv" : "plan"} downloadsCv={downloadsCv} />;
}
