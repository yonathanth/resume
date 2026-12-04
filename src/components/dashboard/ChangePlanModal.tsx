"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Infinity as InfinityIcon, Loader2, Repeat, X } from "lucide-react";
import { ApiError, previewPlanChange, type BillingPeriod, type PaidTier, type PlanChangePreview } from "@/lib/api";
import { usePricing, useStartPurchase } from "@/hooks/use-subscription";
import { FALLBACK_PRICING, PERIODS, PERIOD_LABEL, billedAs, formatPrice, weeklyPrice } from "@/lib/plans";

export interface PlanChoice {
  tier: PaidTier;
  period: BillingPeriod;
}

interface ChangePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The plan the user is on now (null period for a retired product). */
  current: { tier: PaidTier; period: BillingPeriod | null };
  /** When the period they've paid for ends (their next renewal). */
  periodEnd: string | null;
  isProcessing: boolean;
  error: string | null;
  /** Switch to `choice`; `preview` is what they agreed to (charged now, or at the renewal). */
  onConfirm: (choice: PlanChoice, preview: PlanChangePreview) => void;
}

const PERIOD_RANK: Record<BillingPeriod, number> = { weekly: 1, monthly: 2, quarterly: 3 };
const PERIOD_UNIT: Record<BillingPeriod, string> = { weekly: "week", monthly: "month", quarterly: "3 months" };

function formatDate(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "your next renewal";
}

function formatCents(cents: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency ?? "USD" }).format(cents / 100);
  } catch {
    return formatPrice(cents / 100);
  }
}

type Option = { kind: "period"; period: BillingPeriod } | { kind: "lifetime" };

// Plans only go up from here (the backend enforces the same rule): to a
// longer Pro period (weekly → monthly → 3 months), from retired Plus to Pro,
// or to Pro Lifetime. Before anything happens they see what it costs and
// when: an upgrade from Plus is charged the prorated difference now; a longer
// period starts at the renewal and is charged then; Lifetime is paid once at
// checkout and the subscription stops renewing. Same look as CancelPlanModal.
export function ChangePlanModal({ isOpen, onClose, current, periodEnd, isProcessing, error, onConfirm }: ChangePlanModalProps) {
  const { data } = usePricing();
  const pricing = data ?? FALLBACK_PRICING;
  const purchase = useStartPurchase();
  const lifetimeListed = Boolean(pricing.lifetime.offer.listed ?? pricing.lifetime.offer.available);
  const lifetimeOnSale = pricing.lifetime.offer.available;

  // Longer Pro periods than theirs (every Pro period when they're on Plus or a retired product).
  const upgrades = PERIODS.filter((p) => current.tier === "plus" || current.period === null || PERIOD_RANK[p] > PERIOD_RANK[current.period]);
  const firstOption: Option | null = upgrades[0] ? { kind: "period", period: upgrades[0] } : lifetimeOnSale ? { kind: "lifetime" } : null;

  const [choice, setChoice] = useState<Option | null>(firstOption);
  const [preview, setPreview] = useState<PlanChangePreview | null>(null);
  const [confirmLifetime, setConfirmLifetime] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const busy = isProcessing || previewing || purchase.isPending;
  const shownError = localError ?? error ?? (purchase.error instanceof ApiError ? purchase.error.message : purchase.isError ? "Could not start checkout. Please try again." : null);
  const confirming = preview !== null || confirmLifetime;

  const next = async () => {
    if (!choice) return;
    setLocalError(null);
    if (choice.kind === "lifetime") {
      setConfirmLifetime(true);
      return;
    }
    setPreviewing(true);
    try {
      setPreview(await previewPlanChange("pro", choice.period));
    } catch (err) {
      setLocalError(err instanceof ApiError ? err.message : "Could not work out the price. Please try again.");
    } finally {
      setPreviewing(false);
    }
  };
  const back = () => {
    setPreview(null);
    setConfirmLifetime(false);
    setLocalError(null);
  };

  const optionClass = (selected: boolean) =>
    `w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
      selected ? "border-neutral-950 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"
    }`;

  const chosenPeriod = choice?.kind === "period" ? choice.period : null;

  return (
    <div className="fixed inset-0 z-[70] bg-neutral-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-neutral-200 shadow-2xl p-6 relative animate-in zoom-in-95 duration-150">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="absolute top-4 right-4 p-1 rounded-full text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3 bg-neutral-100 text-neutral-700">
          {confirmLifetime ? <InfinityIcon className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
        </div>

        {!confirming ? (
          <>
            <h3 className="text-sm font-bold text-neutral-950 mb-1.5">Upgrade your plan</h3>
            <p className="text-xs text-neutral-500 leading-relaxed mb-4">
              {current.tier === "plus"
                ? "Plus is retired. Move to Pro for every match, tailored resumes and cover letters."
                : `You're on Pro${current.period ? ` · ${PERIOD_LABEL[current.period]}` : ""}. Pay for longer and the week costs less, or pay once for life.`}
            </p>

            {firstOption === null ? (
              <p className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-xs leading-relaxed text-neutral-600">
                You&apos;re already on the longest plan. Pro Lifetime isn&apos;t on sale right now.
              </p>
            ) : (
              <div className="space-y-2" role="radiogroup" aria-label="Plan">
                {upgrades.map((p) => {
                  const price = pricing.plans.pro[p].price;
                  const selected = chosenPeriod === p;
                  return (
                    <button key={p} type="button" role="radio" aria-checked={selected} onClick={() => setChoice({ kind: "period", period: p })} disabled={busy} className={optionClass(selected)}>
                      <span>
                        <span className="block text-sm font-semibold text-neutral-950">Pro · {PERIOD_LABEL[p]}</span>
                        <span className="block text-xs text-neutral-500">
                          <span className="font-semibold text-neutral-800">{weeklyPrice(price, p)} / week</span>
                          {" · "}
                          {billedAs(price, p)}
                        </span>
                      </span>
                      {selected && <Check className="w-4 h-4 text-neutral-950 shrink-0" />}
                    </button>
                  );
                })}
                {lifetimeListed && (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={choice?.kind === "lifetime"}
                    onClick={() => setChoice({ kind: "lifetime" })}
                    disabled={busy || !lifetimeOnSale}
                    className={`${optionClass(choice?.kind === "lifetime")} ${choice?.kind === "lifetime" ? "" : "border-amber-200 bg-amber-50/40"}`}
                  >
                    <span>
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-neutral-950">
                        <InfinityIcon className="h-3.5 w-3.5 text-amber-600" /> Pro Lifetime
                      </span>
                      <span className="block text-xs text-neutral-500">
                        {lifetimeOnSale ? (
                          <>
                            <span className="font-semibold text-neutral-800">{formatPrice(pricing.lifetime.price)} once</span> · No more renewals
                          </>
                        ) : (
                          "Coming soon"
                        )}
                      </span>
                    </span>
                    {choice?.kind === "lifetime" && <Check className="w-4 h-4 text-neutral-950 shrink-0" />}
                  </button>
                )}
              </div>
            )}

            {current.tier === "pro" && current.period !== "weekly" && (
              <p className="mt-3 text-[11px] leading-relaxed text-neutral-400">
                Want to pay less at a time? Cancel your plan, and choose a shorter one when it ends.
              </p>
            )}
            <Link
              href="/dashboard/upgrade"
              className="mt-3 inline-block text-xs font-semibold text-neutral-500 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900"
            >
              What&apos;s in Pro?
            </Link>
          </>
        ) : confirmLifetime ? (
          <>
            <h3 className="text-sm font-bold text-neutral-950 mb-1.5">Get Pro Lifetime?</h3>
            <p className="text-xs text-neutral-500 leading-relaxed">
              You pay <strong className="text-neutral-900">{formatPrice(pricing.lifetime.price)} once</strong> at checkout, and you have Pro for life.
              Your subscription then stops renewing: you&apos;re not charged for it again, and the time you&apos;ve already paid for (until{" "}
              <strong className="text-neutral-900">{formatDate(periodEnd)}</strong>) isn&apos;t refunded.
            </p>
          </>
        ) : (
          preview &&
          chosenPeriod && (
            <>
              <h3 className="text-sm font-bold text-neutral-950 mb-1.5">Switch to Pro · {PERIOD_LABEL[chosenPeriod]}?</h3>
              {preview.timing === "now" ? (
                <p className="text-xs text-neutral-500 leading-relaxed">
                  You get Pro right away. Your card on file is charged <strong className="text-neutral-900">{formatCents(preview.chargeNow, preview.currency)}</strong> now
                  for the rest of this period, then {formatPrice(preview.renewalPrice)} each {PERIOD_UNIT[chosenPeriod]}.
                </p>
              ) : (
                <p className="text-xs text-neutral-500 leading-relaxed">
                  <strong className="text-neutral-900">Nothing is charged today.</strong> You keep your current plan until{" "}
                  <strong className="text-neutral-900">{formatDate(preview.effectiveAt ?? periodEnd)}</strong>. Then your card on file is charged{" "}
                  <strong className="text-neutral-900">{formatPrice(preview.renewalPrice)}</strong> for {PERIOD_UNIT[chosenPeriod]}, and every{" "}
                  {PERIOD_UNIT[chosenPeriod]} after that until you cancel.
                </p>
              )}
            </>
          )
        )}

        {shownError && <p className="text-xs text-rose-600 font-medium leading-relaxed mt-3">{shownError}</p>}

        <div className="flex items-center gap-2.5 mt-4">
          <button
            type="button"
            onClick={confirming ? back : onClose}
            disabled={busy}
            className="flex-1 py-2.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1"
          >
            {confirming ? (
              <>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </>
            ) : (
              "Never mind"
            )}
          </button>
          {confirming ? (
            <button
              type="button"
              onClick={() =>
                confirmLifetime ? purchase.mutate({ product: "plus_lifetime" }) : preview && chosenPeriod && onConfirm({ tier: "pro", period: chosenPeriod }, preview)
              }
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {confirmLifetime
                  ? purchase.isPending
                    ? "Redirecting..."
                    : "Go to checkout"
                  : isProcessing
                    ? "Switching..."
                    : preview?.timing === "now"
                      ? `Pay ${formatCents(preview.chargeNow, preview.currency)} and switch`
                      : "Confirm change"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void next()}
              disabled={busy || !choice}
              className="flex-1 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {previewing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{previewing ? "Checking the price..." : "Continue"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
