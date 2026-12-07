import Link from "next/link";
import type { Metadata } from "next";
import { NOTHING_TO_CONNECT_PATH, NO_APP_CONNECTIONS_TITLE, NO_APP_CONNECTIONS_DESCRIPTION } from "@/lib/collections";
export const metadata: Metadata = {
  title: "Collections", description: "A few useful routines grouped around a clear starting point. Choose what fits, then customize and copy it into your own AI chat.",
  alternates: { canonical: "/collections" },
};
export default function CollectionsPage() {
  return <main className="wrap guide-hub">
    <div className="crumb"><Link href="/">Home</Link> &gt; Collections</div>
    <div className="rhead"><h1>Collections</h1><p>A few useful routines grouped around a clear starting point. Choose what fits, then customize and copy it into your own AI chat.</p></div>
    <div className="cards"><Link className="card gcard" href={NOTHING_TO_CONNECT_PATH}>
      <span className="tag">Five ideas</span><h2>{NO_APP_CONNECTIONS_TITLE}</h2><p>{NO_APP_CONNECTIONS_DESCRIPTION}</p>
      <div className="meta"><span className="ok">Explore the collection</span></div>
    </Link></div>
  </main>;
}
