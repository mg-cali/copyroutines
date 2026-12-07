import { categoryName } from "@/lib/discovery";
import Link from "next/link";
import type { Routine } from "@/lib/content";
import { getPack } from "@/lib/content";
import { needsFor, worksWith } from "@/lib/compat";
import { tagsFor } from "@/lib/tags";

export function RoutineCard({ r, grouped }: { r: Routine; grouped?: boolean }) {
  const pack = getPack(r.pack);
  const ww = worksWith(needsFor(r.slug));
  return (
    <Link className="card rcard" href={`/routines/${r.slug}`}>
      {!grouped && pack && <div className="ctop"><span className="incl">{categoryName(pack)}</span></div>}
      <h3 className="clamp2">{r.title}</h3>
      <p className="clamp3">{r.summary}</p>
      <div className="rtags">{tagsFor(r).map((t) => <span key={t} className="rtag">{t}</span>)}</div>
      <div className="meta"><span className="mline">{r.schedule}</span>{ww && <span className="needs">{ww}</span>}</div>
    </Link>
  );
}

