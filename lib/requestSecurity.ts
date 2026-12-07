/** Shared small-body and canonical-origin checks for browser mutations. */
export class RequestError extends Error { constructor(public status: number, message: string) { super(message); } }
export function requireMutation(req: Request, type: "json" | "form", canonical = process.env.APP_URL || new URL(req.url).origin) {
  let expected: string;
  try { expected = new URL(canonical).origin; } catch { throw new RequestError(503, "Site configuration unavailable."); }
  if (req.headers.get("origin") !== expected || req.headers.get("sec-fetch-site") === "cross-site") throw new RequestError(403, "Please submit this form from this site.");
  const media = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (media !== (type === "json" ? "application/json" : "application/x-www-form-urlencoded")) throw new RequestError(415, "Unsupported form format.");
}
export async function boundedText(req: Request, max = 8192) {
  const declared = req.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > max)) throw new RequestError(413, "Request too large.");
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > max) { await reader.cancel(); throw new RequestError(413, "Request too large."); }
      chunks.push(value);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  } catch (e) { if (e instanceof RequestError) throw e; throw new RequestError(400, "Invalid request body."); }
}
export async function mutationForm(req: Request) { requireMutation(req, "form"); return new URLSearchParams(await boundedText(req)); }
export async function mutationJson(req: Request, canonical?: string): Promise<unknown> {
  requireMutation(req, "json", canonical);
  try { return JSON.parse(await boundedText(req)); } catch (e) { if (e instanceof RequestError) throw e; throw new RequestError(400, "Invalid JSON."); }
}
export function mutationError(e: unknown) {
  return Response.json({ error: e instanceof RequestError ? e.message : "Temporarily unavailable." }, { status: e instanceof RequestError ? e.status : 503, headers: { "Cache-Control": "private, no-store" } });
}
export const validToken = (t: string) => /^[A-Za-z0-9_-]{43}$/.test(t);
export function safeNext(value: string | null) { return value && value.length <= 512 && value.startsWith("/") && !value.startsWith("//") && !/[\\\u0000-\u001f]/.test(value) ? value : "/account"; }

