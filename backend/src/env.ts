import { z } from "zod";

const optionalUrl = z.preprocess((v) => (v === "" ? undefined : v), z.url().optional());

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  /** Signs login sessions and live-editing tokens. */
  AUTH_SECRET: z.string().min(32, "must be at least 32 characters (try: openssl rand -hex 32)"),
  /** The address people open in the browser. */
  APP_URL: z.url().default("http://localhost:3000"),
  /** The live-editing address as seen from the browser. */
  COLLAB_PUBLIC_URL: z.url().default("ws://localhost:4001"),
  PORT: z.coerce.number().default(4000),
  COLLAB_PORT: z.coerce.number().default(4001),
  /** Optional AI services. A feature is switched off when its address is empty. */
  OLLAMA_URL: optionalUrl,
  OLLAMA_MODEL: z.string().default("gemma4:e4b"),
  WHISPER_URL: optionalUrl,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error(`Invalid backend configuration:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = parsed.data;
