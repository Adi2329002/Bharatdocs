import { z } from "zod";

const optionalUrl = z.preprocess((v) => (v === "" ? undefined : v), z.url().optional());

const optionalText = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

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
  /** Optional translator (IndicTrans2), from the translator folder. */
  TRANSLATOR_URL: optionalUrl,
  /** Optional AI services. A feature is switched off when its address is empty. */
  OLLAMA_URL: optionalUrl,
  OLLAMA_MODEL: z.string().default("gemma4:e4b"),
  WHISPER_URL: optionalUrl,
  /** Where the Hunspell dictionaries are. Spelling is switched off for languages without one. */
  DICTIONARY_DIR: z.string().default("/usr/share/hunspell"),
  /** Optional email server, for sign-in emails and password resets. Off when SMTP_HOST is empty. */
  SMTP_HOST: optionalText,
  SMTP_PORT: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().default(587)),
  SMTP_USER: optionalText,
  SMTP_PASSWORD: optionalText,
  /** Such as: BharatDocs <no-reply@example.com>. The email server must allow it. */
  EMAIL_FROM: optionalText,
  /** Receives what visitors write on the contact page. The form is off when this is empty. */
  CONTACT_EMAIL: z.preprocess((v) => (v === "" ? undefined : v), z.email().optional()),
  /** Optional sign-in buttons. Each one appears when both of its values are set. */
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
  MICROSOFT_CLIENT_ID: optionalText,
  MICROSOFT_CLIENT_SECRET: optionalText,
  /** "common" lets in personal, work and school accounts. Use a tenant ID for one organization only. */
  MICROSOFT_TENANT_ID: z.preprocess((v) => (v === "" ? undefined : v), z.string().default("common")),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error(`Invalid backend configuration:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = parsed.data;
