"use client";
import { useEffect, useMemo, useState } from "react";
import { fieldLabel, fieldExample } from "@/lib/fieldLabels";
import { CopyButton } from "@/components/CopyButton";
import { DAYS, buildPrompt, placeholders, schedSentence, serviceName, applyOptionals, formatSetupWhen, isScheduleCustomized, type OptionalSpan,
  type Day, type Sched, type Service } from "@/lib/customize";
import { setupUrlWithWhen } from "@/lib/quickSetup";
import type { Needs } from "@/lib/compat";
import { loadValues, saveValues } from "@/lib/prefs";
import { assistantPhrase, hasAssistantSetup } from "@/lib/assistantSetup";

type Props = { slug: string; prompt: string; schedule: string; name: string; connect: string; sched: Sched | null; mail: boolean; calendar: boolean; email?: boolean; needs?: Needs; optionals?: OptionalSpan[]; free?: boolean; setupUrl?: string | null };
type Global = { service: Service; other: string; tz: string }; // old versions also stored assistant / shared "values"; ignored now
const GKEY = "cr_prefs_v1";
const skey = (slug: string) => `cr_sched_v1:${slug}`;
const okey = (slug: string) => `cr_opt_v1:${slug}`;
const load = <T,>(k: string): Partial<T> => { try { return JSON.parse(localStorage.getItem(k) ?? "{}") as Partial<T>; } catch { return {}; } };
const WEEKDAYS = DAYS.slice(0, 5);
const ALL_SERVICES: Service[] = ["google", "outlook", "other"];

export function Workbench({ slug, prompt, schedule, name, connect, sched, mail, calendar, needs, optionals = [], free = true, setupUrl = null, email = true }: Props) {
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const ready = loadedFor === slug;
  const [service, setService] = useState<Service>("google");
  const [detectedTz, setDetectedTz] = useState("");
  const [tz, setTz] = useState("");
  const [days, setDays] = useState<Day[]>(sched?.days ?? []);
  const [time, setTime] = useState(sched?.time ?? "08:00");
  const [values, setValues] = useState<Record<string, string>>({});
  const [other, setOther] = useState("");
  const [optOn, setOptOn] = useState<Record<string, boolean>>({});
  const base = useMemo(() => applyOptionals(prompt, optionals, optOn), [prompt, optionals, optOn]);
  const optKeys = useMemo(() => new Set(optionals.map((o) => o.key).filter(Boolean) as string[]), [optionals]);
  const phs = useMemo(() => placeholders(base).filter((p) => !optKeys.has(p.key)), [base, optKeys]);

  useEffect(() => {
    const g = load<Global>(GKEY); const s = load<{ days: Day[]; time: string }>(skey(slug));
    let d = ""; try { d = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* ignore */ }
    setDetectedTz(d);
    if (g.service && ALL_SERVICES.includes(g.service)) setService(g.service);
    if (typeof g.other === "string") setOther(g.other.slice(0, 40));
    setTz(g.tz || d);
    setValues(loadValues(localStorage, slug));
    const o = load<Record<string, boolean>>(okey(slug)); setOptOn(Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>);
    if (sched && s.days?.length && /^\d\d:\d\d$/.test(s.time ?? "")) { setDays(s.days); setTime(s.time!); }
    setLoadedFor(slug);
  }, [slug, sched]);
  useEffect(() => { if (ready) localStorage.setItem(GKEY, JSON.stringify({ service, other, tz: tz === detectedTz ? "" : tz })); }, [ready, service, other, tz, detectedTz]);
  useEffect(() => { saveValues(localStorage, slug, loadedFor, values); }, [loadedFor, slug, values]);
  useEffect(() => { if (ready) localStorage.setItem(okey(slug), JSON.stringify(optOn)); }, [ready, slug, optOn]);
  useEffect(() => { if (ready && sched) localStorage.setItem(skey(slug), JSON.stringify({ days, time })); }, [ready, sched, slug, days, time]);

  const onDemand = /^on demand/i.test(schedule);
  const svc: Service | null = mail ? needs?.provider ?? service : null;
  const onOpts = optionals.filter((o) => optOn[o.id] && o.key);
  const valueMap = Object.fromEntries([...phs.map((p) => [p.key, values[p.label] ?? ""]), ...onOpts.map((o) => [o.key!, values[o.label] ?? ""])]);
  const text = buildPrompt(base, sched, { days, time, tz: onDemand && !mail ? undefined : tz || undefined, service: svc, calendar, email, other, values: valueMap });
  const cadence = !days.length ? "custom" : days.length === 7 ? "daily" : days.length === 5 && WEEKDAYS.every((d) => days.includes(d)) ? "weekdays" : "pick";
  const tzList = useMemo(() => { try { return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? []; } catch { return []; } }, []);

  const unfilled = phs.filter((p) => !valueMap[p.key]?.trim()).map((p) => p.key);
  const parts = unfilled.length ? text.split(new RegExp(`(${unfilled.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`)) : [text];

  const whenText = sched && days.length ? formatSetupWhen(days, time, tz || undefined) : schedule;
  const customWhen = sched && days.length && isScheduleCustomized(sched, days, time, tz, detectedTz) ? whenText : null;
  const phraseUrl = free ? undefined : setupUrlWithWhen(setupUrl, customWhen) ?? undefined;
  const connectText = mail && svc ? serviceName(svc, calendar, email, other) + (/optional/i.test(connect) ? " (optional)" : "") : connect || "Nothing to connect";
  const phrase = assistantPhrase(slug, base, values, optKeys, { url: phraseUrl, onDemand, when: whenText, taskText: text, taskName: name });
  const showOpt1 = hasAssistantSetup(slug) && (free || !!setupUrl);
  const manualLine = onDemand
    ? "Paste the task text into your AI chat, add any details it needs and send it when you want a result. Keep a copy for another time if useful."
    : "Prefer to do it yourself? In your AI assistant, create a scheduled task with the name and schedule above, and paste the task text as its instructions.";

  return (<>
    <div className="box mk">
      <h2>Make it yours</h2>
      <p className="muted" style={{ marginBottom: 14 }}>Details are saved in this browser, including shared fields used by other routines. Anyone using this browser may see them.</p>
      <button type="button" className="btn ghost" onClick={() => {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && /^(cr_prefs_v1$|cr_shared_vals_v1$|cr_vals_v1:|cr_sched_v1:|cr_opt_v1:)/.test(key)) localStorage.removeItem(key);
        }
        setValues({}); setOptOn({}); setService("google"); setOther(""); setTz(detectedTz);
        setDays(sched?.days ?? []); setTime(sched?.time ?? "08:00");
      }}>Clear saved setup details</button>
      <div className="mkgrid">
        {mail && <fieldset><legend>Email &amp; calendar</legend><div className="seg">{(needs?.provider ? [needs.provider] : ALL_SERVICES).map((s) =>
          <button key={s} type="button" className={s === svc ? "on" : ""} aria-pressed={s === svc} onClick={() => setService(s)}>{s === "other" ? "Other" : !email ? (s === "google" ? "Google Calendar" : "Outlook Calendar") : s === "google" ? (calendar ? "Gmail + Google Calendar" : "Gmail") : (calendar ? "Outlook + Outlook Calendar" : "Outlook")}</button>)}</div>
          {svc === "other" && <label className="otherapp">App name <input type="text" maxLength={40} value={other} placeholder={email ? "e.g. Yahoo Mail, Proton Mail" : "e.g. Apple Calendar"} onChange={(e) => setOther(e.target.value.slice(0, 40))} /></label>}
          </fieldset>}
        <fieldset><legend>{onDemand ? "When to use it" : "Schedule"}</legend>
          {sched ? (<>
            <div className="seg">
              <button type="button" className={cadence === "daily" ? "on" : ""} onClick={() => setDays([...DAYS])}>Every day</button>
              <button type="button" className={cadence === "weekdays" ? "on" : ""} onClick={() => setDays([...WEEKDAYS])}>Weekdays</button>
              <button type="button" className={cadence === "pick" ? "on" : ""} onClick={() => setDays(days.length === 7 || cadence === "weekdays" ? [days[0] ?? "Monday"] : days)}>Pick days</button>
            </div>
            <div className="daychips" role="group" aria-label="Days">{DAYS.map((d) => <label key={d} className={days.includes(d) ? "on" : ""}><input type="checkbox" checked={days.includes(d)} onChange={() => { const n = days.includes(d) ? days.filter((x) => x !== d) : [...days, d]; if (n.length) setDays(DAYS.filter((x) => n.includes(x))); }} />{d.slice(0, 3)}</label>)}</div>
            <div className="mkrow"><label>Time <input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} /></label>
              <label>Time zone <select value={tz} onChange={(e) => setTz(e.target.value)}>{(tzList.length ? tzList : [tz]).filter(Boolean).map((z) => <option key={z} value={z}>{z}{z === detectedTz ? " (yours)" : ""}</option>)}</select></label></div>
          </>) : <p className="muted">{onDemand ? "Run this when you need it. No schedule is needed." : <>The suggested timing is ({schedule}). Set a different time in your assistant if you like.</>}</p>}
        </fieldset>
        {optionals.length > 0 && <fieldset className="wide"><legend>Optional parts</legend><div className="optlist">{optionals.map((o) => (
          <div key={o.id} className="optrow"><label className="opttoggle"><input type="checkbox" role="switch" checked={!!optOn[o.id]} onChange={(e) => setOptOn({ ...optOn, [o.id]: e.target.checked })} /><span>{o.label}</span></label>
            {optOn[o.id] && o.key && <input type="text" aria-label={o.label} value={values[o.label] ?? ""} placeholder="Leave empty and your assistant will ask" onChange={(e) => setValues({ ...values, [o.label]: e.target.value })} />}</div>))}</div>
          <small className="muted">Off removes that part from the prompt. On keeps it; empty stays in [BRACKETS].</small></fieldset>}
        {phs.length > 0 && <fieldset className="wide"><legend>Your details</legend><div className="phgrid">{phs.map((p) => (
          <label key={p.key}>{fieldLabel(slug, p.label)}{p.optional ? " (optional)" : ""}
            <input type="text" value={values[p.label] ?? ""} placeholder={fieldExample(slug, p.label, p.hint)} onChange={(e) => setValues({ ...values, [p.label]: e.target.value })} /></label>))}</div>
          <small className="muted">Anything left empty stays in [BRACKETS] (highlighted) so your assistant asks you.</small></fieldset>}
      </div>
    </div>
    {showOpt1 && <>
      <section className="box opt1" aria-labelledby="opt1-h">
        <h2 id="opt1-h">Ask your assistant to help <span className="pill">{onDemand ? "Optional setup" : "Recommended"}</span></h2>
        <p className="muted" style={{ margin: "6px 0 10px" }}>Paste this into a new chat with your AI assistant (for example ChatGPT, Grok or Gemini). {onDemand ? "It receives your customized instructions. Ask it to save them for on-demand use if it supports that feature." : "It receives your customized instructions and asks for missing details. Scheduling and connections depend on your assistant and plan."}</p>
        <details className="setup-review"><summary>Review customized setup request</summary><pre id="assistant-phrase" className="phrase">{phrase}</pre></details>
        <CopyButton analytics={{ slug, type: "setup" }} text={phrase} selectTarget="assistant-phrase" label="Copy setup request" disabled={!ready} />
        <h3 style={{ marginTop: 14 }}>{onDemand ? "If you use the setup request" : "After it's created"}</h3>
        <ul className="checklist">
          <li>Answer any questions, then check the setup your assistant confirms.</li>
          {onDemand ? <>
          <li>If your assistant supports saved tasks, check for one named “{name}”, with no schedule or time.</li>
          <li>If saved tasks are supported, run it when you need it: {schedule.replace(/^On demand:\s*/i, "")}.</li>
          </> : <>
          <li>You should see exactly one task, named “{name}”, {sched && days.length ? schedSentence(days, time).replace(/^./, (c) => c.toLowerCase()) : schedule.replace(/^./, (c) => c.toLowerCase())}{tz ? ` (${tz})` : ""}.</li>
          </>}
        </ul>
      </section>
      <h2 className="opt2h" id="opt2-h">Copy manually</h2>
    </>}
    <div className="box setupcard" aria-label="Setup card">
      <h2>{onDemand ? "At a glance" : "Setup card"}</h2>
      <p className="muted" style={{ marginBottom: 8 }}>{onDemand ? "Paste the task text below into your AI chat. These details are a reference, not part of the task text." : "Enter these once in your assistant. They are not part of the task text."}</p>
      <dl className="cardlist">
        <dt>Name</dt><dd>{name}</dd>
        <dt>When</dt><dd>{onDemand ? schedule : whenText}</dd>
        <dt>Connect</dt><dd>{connectText}</dd>
      </dl>
    </div>
    <div className="copy">
      <div className="bar"><span>Task text (what runs each time)</span><span className="desk-only"><CopyButton analytics={{ slug, type: "task" }} disabled={!ready} text={text} selectTarget="prompt-text" /></span></div>
      <pre id="prompt-text">{parts.map((s, i) => unfilled.includes(s) ? <mark key={i}>{s}</mark> : s)}</pre>
      <div className="copysticky"><CopyButton analytics={{ slug, type: "task" }} disabled={!ready} text={text} selectTarget="prompt-text" big /></div>
    </div>
    <p className="muted manual-hint" style={{ margin: "10px 0 0", fontSize: 14.5 }}>{manualLine}</p>
    {mail && svc && <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>Task text includes: “Use my {serviceName(svc, calendar, email, other)} for this.”</p>}
  </>);
}

