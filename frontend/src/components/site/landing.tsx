"use client";

import { type ReactNode, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { PrintField } from "@/components/brand";
import { GreetingArch } from "@/components/greeting-arch";
import { Button } from "@/components/ui/button";
import { t as translateNow, useLanguage, useT } from "@/lib/i18n";
import { canTransliterate, transliterate } from "@/lib/transliterate";
import { cn } from "@/lib/utils";
import { type Language, LANGUAGES, setLanguage } from "@/store/use-language-store";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const heading = "text-balance font-display text-3xl leading-snug sm:text-4xl sm:leading-snug";
/** On the indigo print, in light and dark mode alike. */
const onPrint = "bg-[hsl(var(--print-marigold))] text-[hsl(var(--print-ground))] hover:bg-[hsl(var(--print-marigold)/0.88)] focus-visible:ring-2 focus-visible:ring-[hsl(var(--print-cloth))]";

function Start({ isSignedIn }: { isSignedIn: boolean }) {
  const t = useT();
  return (
    <Button asChild size="lg" className={cn("h-12 text-base", onPrint)}>
      <Link href={isSignedIn ? "/" : "/signup"}>{t(isSignedIn ? "My documents" : "Create an account")}</Link>
    </Button>
  );
}

function Hero({ isSignedIn }: { isSignedIn: boolean }) {
  const t = useT();
  return (
    <section className="relative overflow-hidden bg-[hsl(var(--print-ground))] text-[hsl(var(--print-cloth))]">
      <PrintField className="opacity-[0.13]" />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_70%_45%,transparent_20%,hsl(221_62%_11%/0.75))]" />
      <div className={cn(container, "relative grid items-center gap-x-10 gap-y-12 py-14 md:grid-cols-[1.1fr_1fr] md:py-16")}>
        <div>
          <h1 className="text-balance font-display text-4xl leading-tight sm:text-5xl sm:leading-tight lg:text-6xl lg:leading-tight">{t("Type in English letters. Write in your own script.")}</h1>
          <p className="mt-5 max-w-[48ch] text-lg leading-relaxed opacity-85">{t("A word processor for Indian languages that opens in your browser. Nothing to install.")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Start isSignedIn={isSignedIn} />
            <a href="#try" className="rounded font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--print-cloth))]">{t("Try it here")}</a>
          </div>
        </div>
        <GreetingArch className="mx-auto h-[24rem] md:h-[30rem] lg:h-[34rem]" />
      </div>
    </section>
  );
}

/** The editor's own way of typing, without an account. */
function TryTyping() {
  const t = useT();
  const { language } = useLanguage();
  const [chosen, setChosen] = useState<Language>();
  const [typed, setTyped] = useState("namaste bhaarat");
  const writing = chosen ?? (canTransliterate(language.code) ? language : LANGUAGES.find(({ code }) => code === "hi")!);
  const written = typed.split(/(\s+)/).map((word) => transliterate(word, writing.code) ?? word).join("");

  return (
    <section id="try" className={cn(container, "scroll-mt-28 py-16 sm:py-20")}>
      <h2 className={heading}>{t("Try it here")}</h2>
      <label htmlFor="typed" className="mt-2 block text-muted-foreground">{t("Type words the way they sound, in English letters.")}</label>
      <div className="mt-6 overflow-hidden rounded-lg border border-t-[3px] border-border border-t-primary bg-card">
        <div className="grid md:grid-cols-2">
          <textarea
            id="typed"
            dir="ltr"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={200}
            rows={3}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            className="w-full resize-none bg-transparent p-5 !text-2xl leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:p-6"
          />
          <output htmlFor="typed" lang={writing.code} dir="ltr" className="min-h-28 whitespace-pre-wrap break-words border-t border-border bg-muted/50 p-5 text-3xl leading-relaxed text-[hsl(var(--print-madder))] dark:text-[hsl(var(--print-marigold))] sm:p-6 md:border-s md:border-t-0">
            {written}
          </output>
        </div>
        <div role="group" aria-label={t("Language")} className="flex gap-1.5 overflow-x-auto border-t border-border p-3">
          {LANGUAGES.filter(({ code }) => canTransliterate(code)).map((one) => (
            <button
              key={one.code}
              type="button"
              lang={one.code}
              aria-pressed={one.code === writing.code}
              onClick={() => setChosen(one)}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                one.code === writing.code ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {one.nativeName}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

const TRANSLATIONS = [
  { code: "hi", text: "नमस्ते, आप कैसे हैं?" },
  { code: "as", text: "নমস্কাৰ, আপুনি কেনে আছে?" },
  { code: "ta", text: "வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?" },
];

const Sheet = ({ children }: { children: ReactNode }) => (
  <div aria-hidden className="rounded-lg border border-border bg-card p-6 text-xl leading-relaxed shadow-[0_24px_60px_-32px_hsl(221_58%_23%/0.5)] sm:p-8 sm:text-2xl sm:leading-relaxed">{children}</div>
);

/** Another person's cursor, as in the editor. */
const Cursor = ({ name, color }: { name: string; color: string }) => (
  <span className="relative mx-0.5 inline-block h-[1.2em] w-0.5 align-middle" style={{ background: color }}>
    <span className="absolute -top-5 start-0 whitespace-nowrap rounded-sm px-1.5 py-0.5 font-sans text-xs leading-none text-white" style={{ background: color }}>{name}</span>
  </span>
);

function Showcase({ title, text, isFlipped = false, children }: { title: string; text: string; isFlipped?: boolean; children: ReactNode }) {
  const t = useT();
  return (
    <div className="grid items-center gap-x-14 gap-y-7 md:grid-cols-2">
      <div className={cn(isFlipped && "md:order-last")}>
        <h2 className={heading}>{t(title)}</h2>
        <p className="mt-3 max-w-[52ch] leading-relaxed text-muted-foreground">{t(text)}</p>
      </div>
      {children}
    </div>
  );
}

function TranslationSheet() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % TRANSLATIONS.length), 3500);
    return () => clearInterval(timer);
  }, []);
  return (
    <Sheet>
      <p dir="ltr" lang="en" className="text-base text-muted-foreground sm:text-lg">Hello, how are you?</p>
      {/* All in one place, so the sheet is always as tall as the longest. */}
      <div dir="ltr" className="mt-3 grid text-start">
        {TRANSLATIONS.map(({ code, text }, i) => (
          <p key={code} lang={code} className={cn("transition-opacity duration-700 [grid-area:1/1]", i === index ? "opacity-100" : "opacity-0")}>{text}</p>
        ))}
      </div>
    </Sheet>
  );
}

const MORE = [
  { name: "Spelling and grammar", text: "Spelling in 12 languages, and grammar help from AI." },
  { name: "Ask AI", text: "Let it write, rewrite or summarize for you." },
  { name: "Speech", text: "Speak instead of typing, and have your text read aloud." },
  { name: "Templates", text: "Start from a resume, letter, proposal or meeting notes." },
  { name: "Download", text: "Take your work with you as a PDF, web page or plain text." },
  { name: "Two-factor login", text: "Protect your account with a code from your phone." },
];

function Features() {
  const t = useT();
  return (
    <>
      <section className="border-y border-border bg-muted/60 py-16 sm:py-20">
        <div className={container}>
          <h2 className={heading}>{t("Everything you expect from a word processor")}</h2>
          <p className="mt-3 max-w-[65ch] leading-relaxed text-muted-foreground">{t("Styles, tables, pictures, charts, footnotes, page layout and earlier versions, in a ribbon you already know.")}</p>
          <div className="mt-8 overflow-hidden rounded-lg border border-border shadow-[0_30px_70px_-35px_hsl(221_58%_23%/0.55)]">
            <Image src="/editor-light.webp" alt={t("A document open in the editor")} width={1440} height={860} unoptimized className="block h-auto w-full dark:hidden" />
            <Image src="/editor-dark.webp" alt={t("A document open in the editor")} width={1440} height={860} unoptimized className="hidden h-auto w-full dark:block" />
          </div>
        </div>
      </section>

      <section className={cn(container, "flex flex-col gap-16 py-16 sm:gap-24 sm:py-24")}>
        <Showcase title="Translate while you write" text="Write in English, and each sentence becomes your language. Or translate a whole document at once, with its headings, tables and pictures in place.">
          <TranslationSheet />
        </Showcase>
        <Showcase isFlipped title="Write together" text="Share a document by email and see each other's changes and cursors live.">
          <Sheet>
            <p dir="ltr" lang="hi" className="pt-3 text-start leading-[2.1]">
              हर भाषा की अपनी लिपि<Cursor name="Asha" color="hsl(6 58% 44%)" />, अपना साहित्य और अपनी पहचान<Cursor name="Ravi" color="hsl(219 55% 40%)" /> है।
            </p>
          </Sheet>
        </Showcase>

        {/* Rows hang from a thick top line, the way Devanagari letters hang from theirs. */}
        <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {MORE.map(({ name, text }) => (
            <div key={name} className="border-t-[3px] border-primary pb-9 pt-4">
              <dt className="text-lg font-semibold">{t(name)}</dt>
              <dd className="mt-1 leading-relaxed text-muted-foreground">{t(text)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

function Languages() {
  const t = useT();
  const { language } = useLanguage();
  return (
    <section className="border-t border-border py-16 sm:py-20">
      <div className={cn(container, "text-center")}>
        <h2 className={heading}>{t("The whole app in your language")}</h2>
        <p className="mt-2 text-muted-foreground">{t("Choose one, and this page changes too.")}</p>
        <div role="group" aria-label={t("Language")} className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-x-2 gap-y-1">
          {LANGUAGES.map((one) => (
            <button
              key={one.code}
              type="button"
              lang={one.code}
              aria-pressed={one.code === language.code}
              onClick={() => setLanguage(one).catch(() => toast.error(translateNow("Could not reach the server. Please try again.")))}
              className={cn(
                "rounded-md px-3 py-1.5 text-2xl leading-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:text-3xl sm:leading-normal",
                one.code === language.code ? "text-[hsl(var(--print-madder))] underline decoration-[3px] underline-offset-8 dark:text-[hsl(var(--print-marigold))]" : "text-foreground/75 hover:bg-muted hover:text-foreground",
              )}
            >
              {one.nativeName}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Landing({ isSignedIn }: { isSignedIn: boolean }) {
  const t = useT();
  return (
    <>
      <Hero isSignedIn={isSignedIn} />
      <TryTyping />
      <Features />
      <Languages />
      <section className="relative overflow-hidden bg-[hsl(var(--print-ground))] py-16 text-center text-[hsl(var(--print-cloth))] sm:py-20">
        <PrintField className="opacity-[0.13]" />
        <div className={cn(container, "relative")}>
          <h2 className={cn(heading, "mb-7")}>{t("Write and collaborate in Indian languages.")}</h2>
          <Start isSignedIn={isSignedIn} />
        </div>
      </section>
    </>
  );
}
