import { SITE, siteUrl } from "@/lib/site";
import { FALLBACK_PRICING } from "@/lib/plans";

// schema.org descriptions of the product, for search results.

export const ORGANIZATION = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": siteUrl("/#organization"),
  name: SITE.name,
  // How people also write the name: helps a search for "go moxie" find the site.
  alternateName: ["Go Moxie", "GoMoxie"],
  url: SITE.url,
  // A raster image (Google doesn't take SVG logos), at least 112px square.
  logo: siteUrl("/apple-icon"),
};

export const WEBSITE = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": siteUrl("/#website"),
  name: SITE.name,
  alternateName: ["Go Moxie", "GoMoxie"],
  url: SITE.url,
  publisher: { "@id": siteUrl("/#organization") },
};

// The plans on sale, from the same price list the pricing page falls back
// to (it matches the backend's; Dodo charges in USD).
const pro = FALLBACK_PRICING.plans.pro;
const usd = (n: number) => n.toFixed(2);

export const SOFTWARE_APPLICATION = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE.name,
  url: SITE.url,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: SITE.description,
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro, weekly", price: usd(pro.weekly.price), priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro, monthly", price: usd(pro.monthly.price), priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro, 3 months", price: usd(pro.quarterly.price), priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro Lifetime", price: usd(FALLBACK_PRICING.lifetime.price), priceCurrency: "USD" },
  ],
  publisher: { "@id": siteUrl("/#organization") },
};

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: siteUrl(item.path) })),
  };
}
