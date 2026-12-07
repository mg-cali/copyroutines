"use client";
import { useRef, useState } from "react";
import { recordRoutineCopy, type RoutineCopy } from "@/lib/analyticsClient";

/** Copies text with the async Clipboard API, falling back to a hidden textarea + execCommand (with iOS selection handling). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through */ }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
  document.body.appendChild(ta);
  let ok = false;
  try {
    if (/ipad|iphone|ipod/i.test(navigator.userAgent)) {
      const range = document.createRange(); range.selectNodeContents(ta);
      const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range);
      ta.setSelectionRange(0, text.length);
    } else { ta.select(); }
    ok = document.execCommand("copy");
  } catch { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

/** selectTarget: id of the element to auto-select if copying fails. */
export function CopyButton({ text, selectTarget, big, disabled = false, label = "Copy task text", analytics }: { analytics?: RoutineCopy; text: string; selectTarget?: string; big?: boolean; disabled?: boolean; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (<>
    <button className={`btn copybtn${big ? " big" : ""}${state === "ok" ? " done" : ""}`} type="button" disabled={disabled} onClick={async () => {
      const ok = await copyText(text);
      recordRoutineCopy(ok, analytics);
      if (!ok && selectTarget) {
        const el = document.getElementById(selectTarget);
        if (el) { const details = el.closest("details"); if (details) details.open = true; const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s?.removeAllRanges(); s?.addRange(r); }
      }
      setState(ok ? "ok" : "fail");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setState("idle"), ok ? 2500 : 6000);
    }}>{state === "ok" ? "Copied ✓" : label}</button>
    <span className="sr-live" aria-live="polite" role="status">{state === "ok" ? "Copied to clipboard" : state === "fail" ? "Couldn't copy automatically. The text is selected: press and hold to copy." : ""}</span>
    {state === "fail" && <span className="copyfail">Press and hold the selected text to copy</span>}
  </>);
}
