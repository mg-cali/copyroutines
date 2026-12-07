import { mutationJson, RequestError, mutationError } from "./requestSecurity";
import type { LibraryState } from "./library";

type Dependencies = {
  origin?: string;
  currentUser: () => Promise<{ id: string } | null>;
  publishedRoutine: (slug: string) => unknown;
  read: (userId: string, slug: string) => Promise<LibraryState>;
  write: (userId: string, slug: string, patch: Partial<LibraryState>) => Promise<{ pinned: boolean; setupStatus: string } | null>;
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/** The actual route supplies session/content/database dependencies; tests supply isolated in-memory fixtures. */
export function libraryStateHandlers(deps: Dependencies) {
  return {
    async GET(req: Request) {
      try {
        const user = await deps.currentUser();
        if (!user) return json({ error: "login" }, 401);
        const slug = (new URL(req.url).searchParams.get("slug") ?? "").slice(0, 80);
        if (!deps.publishedRoutine(slug)) return json({ error: "unknown" }, 404);
        return json({ slug, ...await deps.read(user.id, slug) });
      } catch { return json({ error: "db" }, 503); }
    },
    async POST(req: Request) {
      try {
        const user = await deps.currentUser();
        if (!user) return json({ error: "login" }, 401);
        let body: Record<string, unknown>;
        try {
          const value: unknown = await mutationJson(req, deps.origin);
          if (!value || typeof value !== "object" || Array.isArray(value)) return json({ error: "bad" }, 400);
          body = value as Record<string, unknown>;
        } catch (e) { if (e instanceof RequestError) return mutationError(e); return json({ error: "bad" }, 400); }
        const slug = typeof body.slug === "string" ? body.slug.slice(0, 80) : "";
        if (!deps.publishedRoutine(slug)) return json({ error: "unknown" }, 404);
        const patch: Partial<LibraryState> = {};
        if (typeof body.pinned === "boolean") patch.pinned = body.pinned;
        if (body.setupStatus === "not_started" || body.setupStatus === "set_up") patch.setupStatus = body.setupStatus;
        if (!Object.keys(patch).length) return json({ error: "empty" }, 400);
        const row = await deps.write(user.id, slug, patch);
        return json({ slug, pinned: row?.pinned ?? patch.pinned ?? false, setupStatus: row?.setupStatus === "set_up" ? "set_up" : "not_started" });
      } catch { return json({ error: "db" }, 503); }
    },
  };
}
