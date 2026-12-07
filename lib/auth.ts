import crypto from "node:crypto";
import { redeemLoginToken, lockIdentity } from "./authTransactions";
import { cookies } from "next/headers";
import { prisma } from "./db";

export const SESSION_COOKIE = "cr_session";
const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
const token = () => crypto.randomBytes(32).toString("base64url");
export const normEmail = (e: string) => e.trim().toLowerCase();
export const appUrl = () => process.env.APP_URL || "http://localhost:3000";

/** Development-only href for a magic link that belongs to this app. */
export function devLoginHref(dev: string | undefined, env = process.env.NODE_ENV): string | null {
  if (!dev || env === "production") return null;
  let url: URL;
  let app: URL;
  try {
    url = new URL(dev);
    app = new URL(appUrl());
  } catch {
    return null;
  }
  if (url.origin !== app.origin || url.pathname !== "/api/auth/verify") return null;
  const token = url.searchParams.get("token") || "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return url.pathname + url.search;
}

export async function createLoginToken(email: string) {
  const t = token();
  await prisma.$transaction(async tx => {
    await lockIdentity(tx, [normEmail(email)]);
    await tx.loginToken.create({ data: { email: normEmail(email), tokenHash: hash(t), expiresAt: new Date(Date.now() + 15 * 60_000) } });
  });
  return `${appUrl()}/api/auth/verify?token=${t}`;
}

/** Consumes a magic-link token and returns a new session token, or null. */
export const consumeLoginToken = redeemLoginToken;

export async function getCurrentUser() {
  const s = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!s) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hash(s) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function destroySession(s?: string) {
  if (s) await prisma.session.deleteMany({ where: { tokenHash: hash(s) } });
}


