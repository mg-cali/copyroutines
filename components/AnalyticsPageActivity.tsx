import Link from "next/link";
import type { PageActivityRow } from "@/lib/analyticsPageActivity";

export default function AnalyticsPageActivity({ rows, measured, range }: {
  rows: PageActivityRow[]; measured: boolean; range?: { start: string; end: string };
}) {
  const unclassified = rows.some(row => row.unclassifiedCopies !== 0);
  return <section aria-labelledby="page-activity-title">
    <h2 id="page-activity-title">Page activity</h2>
    {range && <p>{range.start} through {range.end} · Pacific dates · includes today’s partial day.</p>}
    <p>Only pages with recorded activity in this window appear. A zero means no events of that type in the returned counters, not proof of no visits or use. Missing pages are not reported as zero. Entrances and copies are separate counts, not a visitor conversion funnel.</p>
    {!measured ? <p>Page activity unavailable: no measured baseline is available.</p> : rows.length === 0 ? <p>No page activity recorded in this window.</p> : <>
      <div className="page-activity-scroll" tabIndex={0} role="region" aria-label="Page activity table, scroll horizontally for all columns">
        <table className="page-activity-table">
          <caption>Recorded activity by page. N/A means routine copies do not apply to that page.</caption>
          <thead><tr><th scope="col">Page</th><th scope="col">Views</th><th scope="col">Entrances</th><th scope="col">Task copies</th><th scope="col">Setup copies</th>{unclassified && <th scope="col">Unclassified copies</th>}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.path ?? "unmapped"}>
            <th scope="row">{row.path ? <><Link href={row.path}>{row.title}</Link><span className="page-activity-path">{row.path}</span></> : <>{row.title}<span className="page-activity-path">Resource no longer recognized; original values withheld.</span></>}</th>
            <td>{row.views}</td><td>{row.entrances}</td>
            <td>{row.routine || row.path === null ? row.taskCopies : "N/A"}</td>
            <td>{row.routine || row.path === null ? row.setupCopies : "N/A"}</td>
            {unclassified && <td>{row.unclassifiedCopies}</td>}
          </tr>)}</tbody>
          <tfoot><tr><th scope="row">All recorded pages, including unmapped</th><td>{rows.reduce((n, r) => n + r.views, 0)}</td><td>{rows.reduce((n, r) => n + r.entrances, 0)}</td><td>{rows.reduce((n, r) => n + r.taskCopies, 0)}</td><td>{rows.reduce((n, r) => n + r.setupCopies, 0)}</td>{unclassified && <td>{rows.reduce((n, r) => n + r.unclassifiedCopies, 0)}</td>}</tr></tfoot>
        </table>
      </div>
      <p className="page-activity-hint">On smaller screens, scroll the table sideways to see all counts.</p>
    </>}
    <p>Initial verification on October 23, 2026 contributed 1 view, 1 AI-category entrance and 1 task copy. These synthetic events are included when that date is in the window; no per-page correction is inferred.</p>
  </section>;
}
