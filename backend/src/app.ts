import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { auth, signInProviders } from "./auth.js";
import { db } from "./db/index.js";
import { canReceiveMessages } from "./email.js";
import { HttpError, type AppEnv } from "./http.js";
import { aiRoutes } from "./routes/ai.js";
import { contactRoutes } from "./routes/contact.js";
import { documentRoutes } from "./routes/documents.js";
import { spellingRoutes } from "./routes/spelling.js";

export const app = new Hono<AppEnv>();

app.onError((error, c) => {
  if (error instanceof HttpError) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

app.get("/api/health", async (c) => {
  await db.execute(sql`select 1`);
  return c.json({ ok: true });
});

app.get("/api/sign-in-providers", (c) => c.json({ ...signInProviders, contact: canReceiveMessages }));

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.route("/api/contact", contactRoutes);

// Everything registered below needs a signed-in user.
app.use("/api/*", async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) throw new HttpError(401, "Please sign in");
  c.set("user", session.user);
  await next();
});
app.use("/api/*", bodyLimit({ maxSize: 25 * 1024 * 1024 }));

app.route("/api/documents", documentRoutes);
app.route("/api/ai", aiRoutes);
app.route("/api/spelling", spellingRoutes);
