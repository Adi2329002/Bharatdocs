import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { Hono } from "hono";
import { z } from "zod";
import { env } from "../env.js";
import { HttpError, parseBody, type AppEnv } from "../http.js";

/**
 * Spelling with Hunspell and open dictionaries. Loading a dictionary takes a fraction of a second, so each request
 * starts its own short process. Odia, Punjabi, Malayalam and Urdu have no dictionary that is good enough yet.
 */
const DICTIONARIES: Record<string, string> = {
  en: "en_GB", hi: "hi_IN", bn: "bn_BD", gu: "gu_IN", mr: "mr_IN", ne: "ne_NP", as: "as_IN", sa: "sa_IN", si: "si_LK", ta: "ta_IN", te: "te_IN", kn: "kn_IN",
};
const languages = Object.keys(DICTIONARIES).filter((code) => existsSync(`${env.DICTIONARY_DIR}/${DICTIONARIES[code]}.dic`));

const MAX_PROCESSES = 4;
let running = 0;
const waiting: (() => void)[] = [];

async function hunspell(language: string, mode: "-l" | "-a", input: string) {
  if (!languages.includes(language)) throw new HttpError(404, "There is no spelling dictionary for this language.");
  // A finished process hands its place straight to the next in line.
  if (running >= MAX_PROCESSES) await new Promise<void>((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await new Promise<string>((resolve, reject) => {
      const child = spawn("hunspell", ["-i", "UTF-8", "-d", `${env.DICTIONARY_DIR}/${DICTIONARIES[language]}`, mode], {
        timeout: 15_000,
        stdio: ["pipe", "pipe", "ignore"],
      });
      const output: Buffer[] = [];
      child.stdout.on("data", (data) => output.push(data));
      child.on("error", reject);
      child.on("close", (code) => (code === 0 ? resolve(Buffer.concat(output).toString("utf8")) : reject(new Error(`hunspell stopped with ${code}`))));
      child.stdin.on("error", () => {}); // Reported through "close"
      child.stdin.end(input);
    });
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

/** Letters only, so that a word can never be read as a Hunspell command. */
const word = z.string().max(60).regex(/^[\p{L}\p{M}\u200c\u200d'’]+$/u).transform((value) => value.normalize("NFC"));
const language = z.string().max(10);

export const spellingRoutes = new Hono<AppEnv>()
  .get("/languages", (c) => c.json({ languages }))

  .post("/check", async (c) => {
    const { language: code, words } = await parseBody(c, z.object({ language, words: z.array(word).min(1).max(2_000) }));
    const wrong = new Set((await hunspell(code, "-l", `${words.join("\n")}\n`)).split("\n"));
    return c.json({ wrong: words.flatMap((value, i) => (wrong.has(value) ? [i] : [])) });
  })

  .post("/suggest", async (c) => {
    const { language: code, word: value } = await parseBody(c, z.object({ language, word }));
    // An answer looks like: "& wrod 3 0: word, rod, trod"
    const line = (await hunspell(code, "-a", `^${value}\n`)).split("\n").find((text) => text.startsWith("&"));
    return c.json({ suggestions: line ? line.slice(line.indexOf(":") + 1).split(",").map((text) => text.trim()).slice(0, 6) : [] });
  });
