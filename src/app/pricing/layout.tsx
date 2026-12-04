import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { formatPrice } from "@/lib/plans";
import { fetchPricing } from "@/lib/pricing-server";

// The pricing page is a client component (checkout buttons), so its metadata
// lives here, with prices from the live price list.
export async function generateMetadata(): Promise<Metadata> {
  const pricing = await fetchPricing();

  return pageMetadata({
    title: "Pricing",
    description: `Find jobs that fit you for free. Pro adds every match, a tailored resume and cover letter for each job, and daily alerts: ${formatPrice(pricing.plans.pro.weekly.price)} a week, ${formatPrice(pricing.plans.pro.monthly.price)} a month, ${formatPrice(pricing.plans.pro.quarterly.price)} for 3 months, or ${formatPrice(pricing.lifetime.price)} once for life. Cancel anytime.`,
    path: "/pricing",
  });
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
