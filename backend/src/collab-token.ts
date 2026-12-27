import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env.js";

/**
 * Short-lived pass that lets one user join one document's live session.
 * The live-editing server may be on another address, where the login cookie is not sent.
 */
export interface CollabClaims {
  userId: string;
  documentId: string;
  expiresAt: number;
}

const LIFETIME_MS = 60_000;
const sign = (payload: string) => createHmac("sha256", env.AUTH_SECRET).update(`collab:${payload}`).digest();

export function createCollabToken(userId: string, documentId: string, now = Date.now()) {
  const claims: CollabClaims = { userId, documentId, expiresAt: now + LIFETIME_MS };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${sign(payload).toString("base64url")}`;
}

export function verifyCollabToken(token: string, now = Date.now()): CollabClaims | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as CollabClaims;
  return claims.expiresAt > now ? claims : null;
}
