import type { NextConfig } from "next";
import packs from "./content/packs.json";
import areas from "./content/areas.json";
import { contentSecurityPolicy, reportingEndpointsHeader } from "./lib/csp";

// Areas were merged into packs: every old /areas/<slug> URL permanently (308) redirects to its pack page.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const headers: { key: string; value: string }[] = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: contentSecurityPolicy({ dev: process.env.NODE_ENV !== "production", upgradeInsecure: process.env.APP_URL ? process.env.APP_URL.startsWith("https://") : process.env.NODE_ENV === "production" }) },
      { key: "Reporting-Endpoints", value: reportingEndpointsHeader() },
    ];
    if (process.env.APP_URL?.startsWith("https://")) headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
    return [{
      source: "/:path*",
      headers,
    }, {
      source: "/api/auth/verify",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    }];
  },
  async redirects() {
    const map = areas.map((a) => ({ a: a.slug, p: packs.find((p) => p.area === a.slug)?.slug }));
    return [
      ...packs.filter(p => !p.hidden).map(p => ({ source: `/packs/${p.slug}`, destination: p.slug === "all-access-bundle" ? "/routines" : `/routines?category=${p.slug}`, permanent: true })),
      ...map.map(({ a, p }) => ({ source: `/areas/${a}`, destination: p && p !== "all-access-bundle" ? `/routines?category=${p}` : "/routines", permanent: true })),
      { source: "/areas/fantasy", destination: "/routines?category=fantasy-all-sports-bundle", permanent: true },
      { source: "/areas/:slug*", destination: "/routines", permanent: true },
      { source: "/areas", destination: "/routines", permanent: true },
      { source: "/packs", destination: "/routines", permanent: true },
      // Merged routines (Oct 2026): old slugs point to the routine that replaced them.
      { source: "/routines/itinerary-builder", destination: "/routines/trip-planner", permanent: true },
      { source: "/routines/trip-prep-countdown", destination: "/routines/trip-planner", permanent: true },
      { source: "/routines/football-lineup-lock-reminder", destination: "/routines/football-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/football-player-news-watch", destination: "/routines/football-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/basketball-lineup-lock-reminder", destination: "/routines/basketball-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/basketball-player-news-watch", destination: "/routines/basketball-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/baseball-lineup-lock-reminder", destination: "/routines/baseball-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/baseball-player-news-watch", destination: "/routines/baseball-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/hockey-lineup-lock-reminder", destination: "/routines/hockey-daily-lineup-and-news-check", permanent: true },
      { source: "/routines/hockey-player-news-watch", destination: "/routines/hockey-daily-lineup-and-news-check", permanent: true },
    ];
  },
};

export default nextConfig;
