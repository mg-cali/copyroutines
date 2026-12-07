import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "FAQ", description: "How CopyRoutines works: free routines, optional accounts for My Library, and how we test routines.", alternates: { canonical: "/faq" } };

const faqs: [string, string][] = [
  ["What is a routine?", "A plain-English set of instructions you copy into your AI assistant so it does a recurring job for you, like sorting your inbox each morning. Each routine page has a setup card, the text to copy and known limits."],
  ["Are all routines free?", "Yes. Every published routine is free. Open a routine page to read and copy its full task text, with no payment or account needed. Browse by goal or topic to find one."],
  ["Do I need an account?", "No account is needed to browse, copy or set up routines. An optional account lets you save routines and track setup status in My Library across devices."],
  ["Do I need a password?", "No. You log in with a link we email you. Enter your email on the login page, then tap the button in the email. The link works once and expires in 15 minutes, and you stay logged in on that device for 30 days."],
  ["The login email didn't arrive.", "Check spam or promotions, and make sure you entered the right email address. Use the same email each time to return to your saved library. You can request a new link from the login page at any time."],
  ["Is logging in by email link safe?", "Yes. It's a common approach (often called a magic link). There's no password to leak or reuse, and only someone with access to your inbox can log in."],
  ["Has every routine been tested?", "Earlier sample runs are not proof of compatibility with every assistant or scheduled access. Some prompts have a re-test pending. Illustrative examples are editorial examples, not test results. Run your chosen routine once by hand and review the result."],
  ["Which assistants does this work with?", "Routines are plain-English instructions you can adapt for your AI assistant. Scheduled tasks, browsing and connectors depend on the provider, plan and region. Each page says which services (like email or calendar) the routine needs. Check with your assistant that it can connect to the apps you use."],
  ["What should I check before I start?", "If a routine uses your email or calendar, its page says what it needs. Check with your AI assistant that it can connect to the app you use (for example Gmail or Outlook). Connectors change often, so your assistant is the best place to check. Your assistant's own plan limits and charges still apply."],
  ["Do I get updates?", "Yes. Published additions and fixes are available free on the site."],
  ["What if I bought a pack before routines became free?", "Your existing refund rights are unchanged. Our 7-day full-refund policy still applies to previous purchases: email support@copyroutines.com within 7 days of purchase with the email you paid with. You can keep using the free routines whether or not you request a refund."],
];

export default function FaqPage() {
  return (<main className="wrap" style={{ maxWidth: 760 }}>
    <div className="crumb"><Link href="/">Home</Link> › FAQ</div>
    <div className="rhead"><h1>Frequently asked questions</h1></div>
    <div style={{ paddingBottom: 48 }}>{faqs.map(([q, a]) => (
      <details key={q} className="box" style={{ marginBottom: 12 }}><summary style={{ fontWeight: 700, cursor: "pointer" }}>{q}</summary><p style={{ marginBottom: 0 }}>{a}</p></details>
    ))}</div>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }) }} />
  </main>);
}

