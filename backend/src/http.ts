import type { Context } from "hono";
import type { z } from "zod";
import type { AuthUser } from "./auth.js";

export interface AppEnv {
  Variables: { user: AuthUser };
}

export class HttpError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 429 | 502 | 503,
    message: string,
  ) {
    super(message);
  }
}

/** Allows this many requests for each key, such as a person or an address, in a moving window of time. */
export function rateLimiter(limit: number, message: string, windowMs = 60_000) {
  const recentRequests = new Map<string, number[]>();
  return (key: string) => {
    const cutoff = Date.now() - windowMs;
    if (recentRequests.size > 1_000) for (const [other, times] of recentRequests) if (times.at(-1)! <= cutoff) recentRequests.delete(other);
    const recent = (recentRequests.get(key) ?? []).filter((time) => time > cutoff);
    if (recent.length >= limit) throw new HttpError(429, message);
    recentRequests.set(key, [...recent, Date.now()]);
  };
}

export async function parseBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.output<T>> {
  const result = schema.safeParse(await c.req.json().catch(() => undefined));
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request");
  }
  return result.data;
}
