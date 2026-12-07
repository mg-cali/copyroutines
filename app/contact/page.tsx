import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contact", description: "How to reach CopyRoutines.", alternates: { canonical: "/contact" } };

export default function Page() {
  return (<main className="wrap" style={{ maxWidth: 760, paddingBottom: 48 }}>
    <div className="crumb"><Link href="/">Home</Link> › Contact</div>
    <div className="rhead"><h1>Contact</h1><p>Last updated December 5, 2026</p></div>
    <h2 style={{ marginTop: 20 }}>Email</h2>
    <p>Write to <a href="mailto:support@copyroutines.com" style={{ color: "#0d7a6f", fontWeight: 600 }}>support@copyroutines.com</a>. We usually reply within 1–2 business days.</p>
    <h2 style={{ marginTop: 20 }}>Who we are</h2>
    <p>CopyRoutines is operated by Moshe Goldstein, an individual in California, United States. All published routines and packs are free, with no payment or account needed. An account is optional for your saved library.</p>
    <h2 style={{ marginTop: 20 }}>Helpful to include</h2>
    <p>Which pack or routine you need help with, which assistant you&apos;re using, and your account email if relevant. For a previous purchase or refund question, include the email you paid with.</p>
    <h2 style={{ marginTop: 20 }}>Account &amp; privacy</h2>
    <p>Change email, download your data, or delete your account in <Link href="/account" style={{ color: "#0d7a6f", fontWeight: 600 }}>Account</Link>. See also <Link href="/privacy">Privacy</Link>, <Link href="/terms">Terms</Link>, and <Link href="/refunds">Refunds</Link>.</p>
  </main>);
}

