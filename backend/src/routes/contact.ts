import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { canReceiveMessages, sendContactMessage } from "../email.js";
import { HttpError, parseBody, rateLimiter } from "../http.js";

const TOO_MANY = "Too many requests. Please try again later.";
const limitVisitor = rateLimiter(3, TOO_MANY, 10 * 60_000);
/** Keeps a flood from many addresses from using up the mail server's allowance, which sign-in links need too. */
const limitEveryone = rateLimiter(30, TOO_MANY, 60 * 60_000);

const message = z.object({
  name: z.string().trim().min(1).max(100).regex(/^[^\r\n]*$/),
  email: z.string().trim().max(200).pipe(z.email()),
  message: z.string().trim().min(1).max(5_000),
  /** Invisible on the page, so only robots fill it in. */
  website: z.string().max(500).default(""),
});

/** Open to visitors without an account. */
export const contactRoutes = new Hono()
  .use(bodyLimit({ maxSize: 64 * 1024 }))
  .post("/", async (c) => {
    if (!canReceiveMessages) throw new HttpError(503, "The contact form is not set up yet. Please write to us on GitHub.");
    const { website, ...body } = await parseBody(c, message);
    if (website) return c.json({ ok: true });
    limitVisitor(c.req.header("x-forwarded-for") ?? "");
    limitEveryone("");
    try {
      await sendContactMessage(body);
    } catch (error) {
      console.error("Could not send a message from the contact page:", error);
      throw new HttpError(502, "The message could not be sent. Please try again later.");
    }
    return c.json({ ok: true });
  });
