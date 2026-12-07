import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Refund policy", description: "All routines are now free. Our refund policy still applies to previous purchases.", alternates: { canonical: "/refunds" } };

export default function Page() {
  return (<main className="wrap" style={{ maxWidth: 760, paddingBottom: 48 }}>
    <div className="crumb"><Link href="/">Home</Link> › Refund policy</div>
    <div className="rhead"><h1>Refund policy</h1><p>Last updated October 22, 2026</p></div>
    <p style={{ marginTop: 12 }}>All published CopyRoutines routines and packs are now free, with no payment or account needed. We no longer sell routine packs. This page preserves the refund policy for previous purchases; becoming free does not reduce your existing refund or consumer rights.</p>
    <h2 style={{ marginTop: 20 }}>7-day full refunds for previous purchases</h2>
    <p>{"If a pack you previously bought doesn't work for you, email support@copyroutines.com within 7 days of purchase with the email you paid with, and we'll refund you in full. No long forms."}</p>
    <h2 style={{ marginTop: 20 }}>How it&apos;s paid back</h2>
    <p>{"Refunds go back to your original payment method through the payment provider used for your purchase. Your bank may take a few business days to show it."}</p>
    <h2 style={{ marginTop: 20 }}>After a refund</h2>
    <p>Your historical purchase record is marked as refunded. You can still use all published routines for free; a refund does not remove that free access.</p>
    <h2 style={{ marginTop: 20 }}>Account settings</h2>
    <p>{"You can change your email, download your data, or delete your account from Account while logged in."}</p>
  </main>);
}

