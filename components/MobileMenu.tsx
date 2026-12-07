"use client";
import Link from "next/link";

export function MobileMenu({ links }: { links: string[][] }) {
  return <details className="mnav"><summary aria-label="Menu">☰</summary>
    <nav className="mnav-panel" aria-label="Mobile navigation">{links.map(([href, label]) =>
      <Link key={href} href={href} onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>{label}</Link>
    )}</nav>
  </details>;
}
