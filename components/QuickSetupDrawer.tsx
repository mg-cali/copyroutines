"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { fieldLabel, fieldExample } from "@/lib/fieldLabels";
import { CopyButton } from "@/components/CopyButton";
import { applyOptionals, buildPrompt, placeholders, type OptionalSpan } from "@/lib/customize";
import { loadValues, saveValues } from "@/lib/prefs";
import { buildQuickSetupPhrase, type QuickSetupPayload } from "@/lib/quickSetup";

type Props = {
  slug: string;
  setupStatus: "not_started" | "set_up";
  onClose: () => void;
  onMarked: (status: "not_started" | "set_up") => void;
};

async function patchState(slug: string, setupStatus: string) {
  const res = await fetch("/api/library/state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ slug, setupStatus }),
  });
  if (!res.ok) throw new Error("save failed");
  return res.json() as Promise<{ setupStatus: string }>;
}

export function QuickSetupDrawer({ slug, setupStatus, onClose, onMarked }: Props) {
  const titleId = useId();
  const [data, setData] = useState<QuickSetupPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [optOn, setOptOn] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(setupStatus);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    setData(null);
    fetch(`/api/library/setup?slug=${encodeURIComponent(slug)}`, { credentials: "same-origin", cache: "no-store" })
      .then(async (res) => {
        if (!live) return;
        if (res.status === 401) { setError("Log in to use Quick setup."); return; }
        if (res.status === 403) { setError("This routine isn’t in your library."); return; }
        if (!res.ok) { setError("Couldn’t load setup."); return; }
        const p = (await res.json()) as QuickSetupPayload;
        setData(p);
        setValues(loadValues(localStorage, p.slug));
        setOptOn({});
        setLoadedFor(p.slug);
      })
      .catch(() => { if (live) setError("Couldn’t load setup."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [slug]);

  useEffect(() => {
    if (!data || loadedFor !== data.slug) return;
    saveValues(localStorage, data.slug, loadedFor, values);
  }, [data, loadedFor, values]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const optionals = useMemo<OptionalSpan[]>(() => data?.optionals ?? [], [data]);
  const optKeys = useMemo(() => new Set(optionals.map((o) => o.key).filter(Boolean) as string[]), [optionals]);
  const base = useMemo(() => (data ? applyOptionals(data.prompt, optionals, optOn) : ""), [data, optionals, optOn]);
  const fields = useMemo(() => (data ? placeholders(base).filter((p) => !optKeys.has(p.key)) : []), [data, base, optKeys]);
  const customizedText = useMemo(() => buildPrompt(base, null, { values: Object.fromEntries([
    ...fields.map(p => [p.key, values[p.label] ?? ""]),
    ...optionals.filter(o => optOn[o.id] && o.key).map(o => [o.key!, values[o.label] ?? ""]),
  ]) }), [base, fields, values, optionals, optOn]);

  const phrase = useMemo(() => {
    if (!data) return "";
    return buildQuickSetupPhrase(data.slug, base, values, {
      setupUrl: data.setupUrl,
      onDemand: data.onDemand,
      skipKeys: optKeys,
      when: data.schedule,
      taskName: data.taskName,
      taskText: customizedText,
    });
  }, [data, base, values, optKeys, customizedText]);

  const markSetUp = async () => {
    setBusy(true);
    try {
      const r = await patchState(slug, "set_up");
      const next = r.setupStatus === "set_up" ? "set_up" : "not_started";
      setStatus(next);
      onMarked(next);
    } catch { /* keep prior */ }
    setBusy(false);
  };

  return (
    <div className="qs-root" role="presentation">
      <button type="button" className="qs-backdrop" aria-label="Close Quick setup" onClick={onClose} />
      <aside className="qs-drawer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="qs-head">
          <div>
            <p className="qs-kicker">Quick setup</p>
            <h2 id={titleId}>{data?.title ?? "Loading…"}</h2>
          </div>
          <button type="button" className="qs-close" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className="qs-body">
          {loading && <p className="muted">Loading setup…</p>}
          {error && <p className="qs-err">{error}</p>}
          {data && !error && (
            <>
              <section className="qs-sec" aria-labelledby="qs-card">
                <h3 id="qs-card">Setup card</h3>
                <p className="muted qs-note">Quick setup uses the schedule and connections below. Only the details and optional parts you choose in this drawer are copied. For a different service or schedule, <Link href={`/routines/${data.slug}`}>customize on the routine page</Link>.</p>
                <dl className="qs-cardlist">
                  <dt>Name</dt><dd>{data.taskName}</dd>
                  <dt>When</dt><dd>{data.schedule}</dd>
                  <dt>Connect first</dt><dd>{data.connectFirst}</dd>
                </dl>
                {data.connectFirst !== "Nothing to connect" && (
                  <p className="muted qs-note">Connect {data.connectFirst} in your assistant before you paste the phrase.</p>
                )}
              </section>

              {(fields.length > 0 || optionals.length > 0) && (
                <section className="qs-sec" aria-labelledby="qs-details">
                  <h3 id="qs-details">Your details</h3>
                  <p className="muted qs-note">Saved on this device and reused for the same fields on other routines. Leave blank and your assistant will ask.</p>
                  {optionals.length > 0 && (
                    <div className="optlist qs-opts">
                      {optionals.map((o) => (
                        <div key={o.id} className="optrow">
                          <label className="opttoggle">
                            <input type="checkbox" role="switch" checked={!!optOn[o.id]} onChange={(e) => setOptOn({ ...optOn, [o.id]: e.target.checked })} />
                            <span>{o.label}</span>
                          </label>
                          {optOn[o.id] && o.key && (
                            <input type="text" aria-label={o.label} value={values[o.label] ?? ""} placeholder="Leave empty and your assistant will ask"
                              onChange={(e) => setValues({ ...values, [o.label]: e.target.value })} />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {fields.length > 0 && (
                    <div className="phgrid">
                      {fields.map((p) => (
                        <label key={p.key}>{fieldLabel(data.slug, p.label)}{p.optional ? " (optional)" : ""}
                          <input type="text" value={values[p.label] ?? ""} placeholder={fieldExample(data.slug, p.label, p.hint)}
                            onChange={(e) => setValues({ ...values, [p.label]: e.target.value })} />
                        </label>
                      ))}
                    </div>
                  )}
                </section>
              )}

              <section className="qs-sec opt1" aria-labelledby="qs-opt1">
                <h3 id="qs-opt1">Ask your assistant to help <span className="pill">Recommended</span></h3>
                <p className="muted qs-note">
                  Paste into a new chat with your AI assistant (for example ChatGPT, Grok or Gemini).
                  {data.onDemand
                    ? " It receives your customized text. Ask it to save an on-demand task if it supports that feature."
                    : " It receives your customized text and asks for missing details. Scheduling and connections depend on your assistant and plan."}
                </p>
                <pre id={`qs-phrase-${data.slug}`} className="phrase">{phrase}</pre>
                <CopyButton analytics={{ slug: data.slug, type: "setup" }} text={phrase} selectTarget={`qs-phrase-${data.slug}`} label="Copy phrase" big />
              </section>

              <section className="qs-sec" aria-labelledby="qs-after">
                <h3 id="qs-after">After it’s created</h3>
                <ul className="checklist">
                  <li>If it asks for missing details, answer in the chat and ask it to confirm the final setup.</li>
                  {data.onDemand ? (
                    <>
                      <li>If your assistant supports saved tasks, check for one named “{data.taskName}”, with no schedule or time.</li>
                      <li>If saved tasks are supported, run it when you need it: {data.schedule.replace(/^On demand:\s*/i, "")}.</li>
                    </>
                  ) : (
                    <>
                      <li>You should see exactly one task, named “{data.taskName}”.</li>
                    </>
                  )}
                </ul>
                <div className="qs-markrow">
                  <button type="button" className="btn" disabled={busy || status === "set_up"} onClick={markSetUp}>
                    {status === "set_up" ? "Marked as set up ✓" : "Mark as set up"}
                  </button>
                </div>
              </section>

              <details className="qs-manual">
                <summary>Copy manually</summary>
                <div className="qs-manualbody">
                  <p className="muted qs-note">{data.onDemand
                    ? "Paste the task text into your AI chat, add any details it needs and send it when you want a result. Keep a copy for another time if useful."
                    : "Prefer to do it yourself? In your AI assistant, create a scheduled task with the name and schedule above, and paste the task text as its instructions."}</p>
                  <h4>Task text</h4>
                  <pre className="qs-tasktext">{customizedText}</pre>
                  <CopyButton analytics={{ slug: data.slug, type: "task" }} text={customizedText} label="Copy task text" />
                </div>
              </details>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
