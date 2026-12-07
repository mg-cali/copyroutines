import { socialMetadata } from "@/lib/socialMetadata";
import Link from "next/link";
import type { Metadata } from "next";
import { getRoutine } from "@/lib/content";
import { NOTHING_TO_CONNECT, NOTHING_TO_CONNECT_PATH, NO_APP_CONNECTIONS_TITLE, NO_APP_CONNECTIONS_DESCRIPTION } from "@/lib/collections";

const description = NO_APP_CONNECTIONS_DESCRIPTION;
export const metadata: Metadata = {
  title: NO_APP_CONNECTIONS_TITLE, description,
  alternates: { canonical: NOTHING_TO_CONNECT_PATH },
  ...socialMetadata(NO_APP_CONNECTIONS_TITLE, description),
  openGraph: { ...socialMetadata(NO_APP_CONNECTIONS_TITLE, description).openGraph, title: NO_APP_CONNECTIONS_TITLE, description, url: NOTHING_TO_CONNECT_PATH },
};
export default function NothingToConnectPage() {
  const entries = NOTHING_TO_CONNECT.map(entry => ({ ...entry, routine: getRoutine(entry.slug)! }));
  return <main className="wrap guide-hub">
    <div className="crumb"><Link href="/">Home</Link> &gt; <Link href="/collections">Collections</Link> &gt; {NO_APP_CONNECTIONS_TITLE}</div>
    <div className="rhead"><span className="tag">Collection</span><h1>{NO_APP_CONNECTIONS_TITLE}</h1><p>Use your own AI chat without linking email, calendar or other apps. Bring one piece of text or one small question. You still need access to an AI chat; these instructions are free to read and copy without a CopyRoutines account. Your AI provider&apos;s access rules and limits still apply.</p></div>
    <section className="guide-section" aria-labelledby="text-jobs"><h2 id="text-jobs">Start with the text you already have</h2><p className="muted">These two routines work on demand. Paste your notes or message into your AI chat after the instructions; you do not need to put that text on this website.</p>
      <div className="cards">{entries.slice(0,2).map(entry => <Link className="card gcard" href={"/routines/" + entry.slug + "#opt2-h"} key={entry.slug}><div className="ctop"><span className="tag">{entry.mode}</span></div><h3>{entry.routine.title}</h3><p>{entry.choose}</p><p><b>Bring:</b> {entry.supply}</p><div className="meta"><span className="ok">Open and copy</span></div></Link>)}</div>
    </section>
    <section className="guide-section" aria-labelledby="everyday-ideas"><h2 id="everyday-ideas">Or try an everyday idea</h2><p className="muted">These pages also offer recurring setup. For one answer now, use the manual adaptation below instead.</p>
      <div className="cards">{entries.slice(2).map(entry => <Link className="card gcard" href={"/routines/" + entry.slug + "#opt2-h"} key={entry.slug}><div className="ctop"><span className="tag">{entry.mode}</span></div><h3>{entry.routine.title}</h3><p>{entry.choose}</p><p><b>Bring:</b> {entry.supply}</p><div className="meta"><span className="ok">Open and copy</span></div></Link>)}</div>
    </section>
    <section className="box gbody" aria-labelledby="use-once"><h2 id="use-once">Get one result in a chat</h2><ol>
      <li>Open the routine, fill in any preferences under <b>Make it yours</b>, then use <b>Copy manually</b> and <b>Copy task text</b>.</li>
      <li>For the notes and message routines, paste the instructions into your AI chat and add your source text beneath them.</li>
      <li>For dinner, language practice or a daily idea, replace the opening paragraph about an already-scheduled task with: <q>Do this once in this chat and reply now. Do not create, edit or schedule any task, reminder or routine.</q> Keep the remaining instructions. For language practice, add a situation in chat; for a daily idea, add your starting level there.</li>
      <li>Send it, inspect the answer and ask for a specific correction. This does not require a saved task or a schedule.</li>
    </ol><p>Use <b>Copy task text</b> for this exercise. <b>Copy setup request</b> is for asking your assistant to help set up future use. Remove private details before sharing text with an AI provider.</p>
    <p>See a worked example: <Link href="/guides/turn-notes-into-next-steps">turn rough notes into decisions and next steps</Link>. For dinner, follow the <Link href="/guides/plan-dinners-and-fix-the-grocery-list">three-dinner walkthrough</Link>; for learning, try <Link href="/guides/your-first-useful-ai-result">your first useful AI result</Link>.</p></section>
  </main>;
}
