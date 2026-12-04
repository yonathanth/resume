import type { NextConfig } from "next";

// The signed-in app and the admin never belong in search results, even if a
// link to them gets out (robots.txt keeps crawlers from fetching them; this
// covers a page that's reached anyway).
const NO_INDEX_PATHS = ["/dashboard/:path*", "/admin/:path*", "/auth/:path*", "/payment/:path*", "/dev/:path*"];

// Hosted (Vercel + the API on Render): BACKEND_URL is the API's address, and
// the browser reaches it through this site at /api/v1 — so the sign-in cookie
// is first-party (browsers block third-party ones) and nothing needs CORS.
// Locally it's unset and the browser calls the API directly.
const BACKEND_URL = process.env.BACKEND_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  // Share images read their fonts and template pictures from assets/og/ at
  // runtime (a template's picture by its id), which tracing can't see: ship
  // them with every share-image route, and only those.
  outputFileTracingIncludes: {
    "/**/opengraph-image*": ["./assets/og/**/*"],
    "/**/opengraph-image*/**": ["./assets/og/**/*"],
  },
  async rewrites() {
    return BACKEND_URL ? [{ source: "/api/v1/:path*", destination: `${BACKEND_URL}/api/v1/:path*` }] : [];
  },
  async headers() {
    return NO_INDEX_PATHS.map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }));
  },
  async redirects() {
    return [
      {
        source: "/get-started",
        destination: "/signup",
        permanent: false,
      },
      // The Builder moved from /dashboard to /dashboard/builder (Home took
      // /dashboard): an old flow link (/dashboard?flow=...) still opens its
      // flow there; the query string comes along.
      {
        source: "/dashboard",
        has: [{ type: "query", key: "flow" }],
        destination: "/dashboard/builder",
        permanent: false,
      },
      { source: "/dashboard/home", destination: "/dashboard", permanent: false },
    ];
  },
};

export default nextConfig;
