import { MobileMenu } from "@/components/MobileMenu";
import Link from "next/link";

export function Header() {
  const links = [["/routines", "Browse routines"], ["/collections", "Collections"], ["/guides", "Guides"], ["/#how", "How it works"], ["/faq", "FAQ"], ["/library", "My Library"]];
  return (
    <header><div className="wrap">
      <Link className="logo" href="/"><i>C</i>Copy<span>Routines</span></Link>
      <nav className="dnav">{links.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
      <MobileMenu links={links} />
    </div></header>
  );
}

export function Footer() {
  return (
    <footer><div className="wrap">
      <div><div className="logo" style={{ color: "#fff" }}><i>C</i>Copy<span style={{ color: "#5fd1bf" }}>Routines</span></div>
        <p style={{ marginTop: 10 }}>Useful things to do with your AI assistant. Free instructions to adapt and copy. © 2026 CopyRoutines</p>
        <p style={{ marginTop: 8 }}>{[["/collections","Collections"],["/guides","Guides"],["/faq","FAQ"],["/privacy","Privacy"],["/terms","Terms"],["/contact","Contact"]].map(([h, t]) => <Link key={h} href={h} style={{ color: "#cfe3df", marginRight: 14 }}>{t}</Link>)}</p></div>
      <div className="note"><b>Please note:</b> CopyRoutines offers productivity routines only. Nothing here is financial, medical, legal or tax advice. Routines run inside your own assistant; review what it does before relying on it. ChatGPT, Grok, Gemini, Claude, Gmail and Outlook are trademarks of their owners. CopyRoutines is not affiliated with OpenAI, xAI, Google, Anthropic or Microsoft. See our <Link href="/privacy" style={{ color: "#cfe3df" }}>Privacy policy</Link>.</div>
    </div></footer>
  );
}

