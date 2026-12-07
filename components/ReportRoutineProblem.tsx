"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CopyButton } from "./CopyButton";
import { REPORT_CATEGORIES } from "@/lib/feedback";

export function ReportRoutineProblem({ slug, title, available }: { slug: string; title: string; available: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const requestId = useRef<string | null>(null);
  const [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const [error, setError] = useState(""), [draft, setDraft] = useState("");
  function updateDraft() {
    requestId.current = null;
    const fields = new FormData(form.current!);
    setDraft("Routine: " + title + "\nhttps://copyroutines.com/routines/" + slug + "\nCategory: " + fields.get("category") + "\n\n" + fields.get("message"));
    setError(""); setSent(false);
  }
  function trapFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("a[href],button,input,textarea,select,[tabindex]")].filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest('[aria-hidden="true"]') && el.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !available) return;
    const fields = new FormData(event.currentTarget);
    requestId.current ??= crypto.randomUUID();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/routine-feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, category: fields.get("category"), message: fields.get("message"), email: fields.get("email"), website: fields.get("website"), requestId: requestId.current }),
      });
      const result = await response.json();
      if (response.ok && result.ok === true) setSent(true);
      else setError(typeof result.error === "string" ? result.error : "Couldn’t confirm delivery. Your text is still here.");
    } catch { setError("Couldn’t confirm delivery. Your text is still here; retrying uses the same duplicate-prevention key."); }
    finally { setBusy(false); }
  }
  return <div className="routine-report">
    <button type="button" className="btn ghost" onClick={() => dialog.current?.showModal()}>Report a problem with this routine</button>
    <dialog ref={dialog} onKeyDown={trapFocus} aria-labelledby={"report-title-" + slug} aria-describedby={"report-privacy-" + slug} className="report-dialog">
      <div className="report-head"><h2 id={"report-title-" + slug}>Report a problem</h2><button type="button" className="btn ghost" aria-label="Close report form" onClick={() => dialog.current?.close()}>Close</button></div>
      <p><b>Routine:</b> {title}</p>
      <p className="muted" id={"report-privacy-" + slug}>Only this routine’s name and link and the fields you enter below are included. Don’t paste private prompts, inbox or calendar content, passwords or account details. Saved setup details are never attached.</p>
      {!available && <p className="notice" role="status">Report delivery is not enabled yet. Nothing will be sent. You can prepare and copy a report, or see <Link href="/contact">Contact</Link> for current support details.</p>}
      {sent ? <div role="status"><p><b>Your report was accepted for delivery.</b></p><p>Thanks for helping improve this routine. This does not confirm that someone has read it.</p></div> :
      <form ref={form} onSubmit={submit} onChange={updateDraft}>
        <fieldset disabled={busy}>
          <label>Problem type<select name="category" required defaultValue="setup">{Object.entries(REPORT_CATEGORIES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>What went wrong?<textarea name="message" required minLength={20} maxLength={2000} rows={6} placeholder="What did you expect, and what happened instead?" aria-describedby={"report-length-" + slug} /></label>
          <small id={"report-length-" + slug}>20–2,000 characters. Please describe the issue without private content.</small>
          <label>Reply email (optional)<input name="email" type="email" maxLength={254} autoComplete="email" /></label>
          <small>Used only to follow up about this report. No account or newsletter signup.</small>
          <div className="report-trap" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          {error && <p role="alert" className="report-error">{error}</p>}
          <div className="report-actions"><button className="btn" type="submit" disabled={!available || busy}>{busy ? "Sending…" : "Send report"}</button><CopyButton text={draft} label="Copy report" disabled={draft.length < 20 || busy} /></div>
          <p className="muted"><Link href="/privacy">Privacy</Link> · Sending shares your message and optional reply address with CopyRoutines and its email provider.</p>
        </fieldset>
      </form>}
    </dialog>
  </div>;
}
