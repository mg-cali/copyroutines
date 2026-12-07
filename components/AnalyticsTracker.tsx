"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { configureAnalytics } from "@/lib/analyticsClient";

export function AnalyticsTracker({ enabled, paths, slugs }: { enabled: boolean; paths: string[]; slugs: string[] }) {
  const pathname = usePathname();
  useEffect(() => {
    const client = configureAnalytics(enabled, paths, slugs);
    if (!client) return;
    const timer = window.setInterval(() => void client.flush(), 5000);
    const hide = () => { if (document.visibilityState === "hidden") void client.flush(); };
    const leave = () => { void client.flush(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
  }, [enabled, paths, slugs]);
  useEffect(() => {
    if (!pathname) return;
    const client = configureAnalytics(enabled, paths, slugs);
    client?.visit(pathname, document.referrer, window.location.origin);
  }, [pathname, enabled, paths, slugs]);
  return null;
}
