import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of use", description: "The simple rules for using CopyRoutines.", alternates: { canonical: "/terms" } };

export default function Page() {
  return (<main className="wrap" style={{ maxWidth: 760, paddingBottom: 48 }}>
    <div className="crumb"><Link href="/">Home</Link> › Terms of use</div>
    <div className="rhead"><h1>Terms of use</h1><p>Last updated October 22, 2026</p></div>

    <p style={{ marginTop: 12 }}>These terms govern your use of copyroutines.com and the routines and packs available there. CopyRoutines is operated by Moshe Goldstein, an individual in California, United States. Contact: <a href="mailto:support@copyroutines.com" style={{ color: "#0d7a6f", fontWeight: 600 }}>support@copyroutines.com</a>.</p>
    <p style={{ marginTop: 10, fontSize: 14, color: "#5a6f82" }}>This is not legal advice. By using the site, you agree to these terms.</p>

    <h2 style={{ marginTop: 24 }}>What you get (license)</h2>
    <p>All published routines and packs are free to access on this site, including published additions and fixes. You have a personal license to use them for your personal or own-business use. You may not resell, republish, redistribute, or share full task text as a product. Free access does not make the content open source or remove these license restrictions.</p>

    <h2 style={{ marginTop: 24 }}>Free access and previous purchases</h2>
    <p>No payment or account is needed to read, copy or set up published routines. An account is optional for saving routines and setup status in My Library. Your AI assistant may have its own charges and plan limits. For purchases made before routines became free, the existing <Link href="/refunds" style={{ color: "#0d7a6f", fontWeight: 600 }}>7-day refund policy</Link> and any applicable consumer rights remain unchanged.</p>

    <h2 style={{ marginTop: 24 }}>Your assistant, your responsibility</h2>
    <p>Routines are instructions you copy into your own AI assistant (for example ChatGPT, Grok, Gemini, or Claude). Assistants can make mistakes. Check what yours does before you rely on it, especially before it sends, deletes, buys, or changes anything. Whether your assistant can connect to apps you use (email, calendar, and so on) depends on that assistant and can change. Check with your assistant before you start.</p>
    <p style={{ marginTop: 10 }}>Your use of any AI assistant is also subject to that provider&apos;s own terms and privacy policy. We are not responsible for those services.</p>

    <h2 style={{ marginTop: 24 }}>No professional advice</h2>
    <p>CopyRoutines offers productivity routines only. Nothing here is financial, medical, legal, or tax advice. Do not use routines as a substitute for a qualified professional.</p>

    <h2 style={{ marginTop: 24 }}>Testing labels</h2>
    <p>&quot;Tested on Grok Bot&quot; (or similar) means we ran the routine on Grok Bot with sample data in practice runs (not on a live schedule) before publishing. We do not promise identical results on every assistant. Try a routine once by hand before you rely on it.</p>

    <h2 style={{ marginTop: 24 }}>Trademarks</h2>
    <p>ChatGPT, Grok, Gemini, Claude, Gmail, Outlook, and other product names are trademarks of their respective owners. CopyRoutines is not affiliated with, endorsed by, or sponsored by OpenAI, xAI, Google, Anthropic, Microsoft, or those trademark owners.</p>

    <h2 style={{ marginTop: 24 }}>Limitation of liability</h2>
    <p>To the fullest extent allowed by law, CopyRoutines and Moshe Goldstein are not liable for indirect, incidental, special, consequential, or punitive damages, or for loss of data, profits, or business, arising from your use of the site or routines. Our total liability for any claim related to a purchase is limited to the amount you paid for that pack. Some places do not allow certain limits; in those places, our liability is limited to the maximum permitted.</p>

    <h2 style={{ marginTop: 24 }}>Governing law</h2>
    <p>These terms are governed by the laws of the State of California, USA, without regard to conflict-of-law rules. Courts in California have exclusive jurisdiction, except where consumer protection law requires otherwise.</p>

    <h2 style={{ marginTop: 24 }}>Changes</h2>
    <p>We may update routines and these terms. Continued use after a change means you accept the updated terms. Questions: support@copyroutines.com.</p>
  </main>);
}

