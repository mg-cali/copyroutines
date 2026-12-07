import type { Metadata, Viewport } from "next";
import "./globals.css";
import { socialMetadata } from "@/lib/socialMetadata";
import { Header, Footer } from "@/components/Chrome";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { getAnalyticsCatalog } from "@/lib/analyticsCatalog";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "CopyRoutines: copy-paste routines for your AI assistant", template: "%s | CopyRoutines" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  ...socialMetadata("CopyRoutines: copy-paste routines for your AI assistant", SITE_DESCRIPTION),
  openGraph: { ...socialMetadata("CopyRoutines: copy-paste routines for your AI assistant", SITE_DESCRIPTION).openGraph, type: "website", url: "/" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const enabled = process.env.SHOW_HIDDEN_PACKS !== "1" && process.env.ANALYTICS_ENABLED === "1" && !!process.env.ANALYTICS_OWNER_ID?.trim();
  const catalog = enabled ? getAnalyticsCatalog() : { paths: [], slugs: [] };
  return <html lang="en"><body><Header />{children}<Footer /><AnalyticsTracker enabled={enabled} paths={catalog.paths} slugs={catalog.slugs} /></body></html>;
}
