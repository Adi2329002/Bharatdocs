"use client";

import { useEffect, useState } from "react";
import { Mandala, PrintBorder, PrintField } from "@/components/brand";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// What the editor really produces for these words.
const GREETINGS = [
  { typed: "namaste", written: "नमस्ते", language: "Hindi", code: "hi" },
  { typed: "vaNakkam", written: "வணக்கம்", language: "Tamil", code: "ta" },
  { typed: "bhaarat", written: "ভারত", language: "Bengali", code: "bn" },
  { typed: "namaste", written: "నమస్తే", language: "Telugu", code: "te" },
  { typed: "namaste", written: "નમસ્તે", language: "Gujarati", code: "gu" },
  { typed: "namaste", written: "നമസ്തേ", language: "Malayalam", code: "ml" },
];
const LETTER_MS = 130;
const PAUSE_MS = 450;
const SHOW_MS = 3200;

/** Types each greeting in English letters, then writes it. Stands still for people who prefer less motion. */
function useGreeting() {
  const [{ index, letters }, setState] = useState({ index: 0, letters: Infinity });
  const { typed } = GREETINGS[index];
  const isWritten = letters > typed.length;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const delay = isWritten ? SHOW_MS : letters === typed.length ? PAUSE_MS : LETTER_MS;
    const timer = setTimeout(
      () => setState(isWritten ? { index: (index + 1) % GREETINGS.length, letters: 0 } : { index, letters: letters + 1 }),
      delay,
    );
    return () => clearTimeout(timer);
  }, [index, letters, isWritten, typed]);

  return { ...GREETINGS[index], typed: typed.slice(0, letters), isWritten };
}

const Written = ({ greeting: { written, code, isWritten }, className }: { greeting: ReturnType<typeof useGreeting>; className?: string }) => (
  <span lang={code} className={cn("block whitespace-nowrap leading-[1.5] transition duration-500 ease-out", isWritten ? "opacity-100" : "translate-y-1 opacity-0 blur-[3px] duration-0", className)}>
    {written}
  </span>
);

const Typed = ({ greeting: { typed }, className }: { greeting: ReturnType<typeof useGreeting>; className?: string }) => (
  <span dir="ltr" className={cn("inline-flex items-center font-medium tracking-wide", className)}>
    {typed || "\u200b"}
    <span className="ms-0.5 h-[1.1em] w-0.5 bg-current motion-safe:animate-[caret_1s_steps(1)_infinite]" />
  </span>
);

// Half of a cusped arch, as in Mughal and Rajput windows; the other half is its mirror image.
const arch = (left: number, top: number) => {
  const right = 400 - left;
  const x = (share: number) => left + (200 - left) * share;
  const y = (share: number) => top + 220 * share;
  const points = [[0, 1], [0.09, 0.7], [0.29, 0.45], [0.55, 0.27], [0.8, 0.17]].map(([a, b]) => [x(a), y(b)]);
  const up = points.slice(1).map(([a, b]) => `A40 40 0 0 1 ${a} ${b}`).join("");
  const down = points.slice(0, -1).reverse().map(([a, b]) => `A40 40 0 0 1 ${400 - a} ${b}`).join("");
  const [shoulderX, shoulderY] = points[4];
  return `M${left} 560V${y(1)}${up}Q${x(0.95)} ${y(0.13)} 200 ${top}Q${400 - x(0.95)} ${y(0.13)} ${400 - shoulderX} ${shoulderY}${down}V560H${right}Z`;
};

/** A lit window in which a greeting is typed in English letters and appears in its own script. */
export function GreetingArch({ className }: { className?: string }) {
  const t = useT();
  const greeting = useGreeting();
  return (
    <div aria-hidden className={cn("relative aspect-[400/560] h-[min(66dvh,38rem)] max-w-full", className)}>
      <svg viewBox="0 0 400 560" className="absolute inset-0 size-full overflow-visible drop-shadow-[0_18px_40px_hsl(221_62%_8%/0.55)]">
        <defs>
          <radialGradient id="arch-light" cx="50%" cy="36%" r="75%">
            <stop offset="0" stopColor="hsl(40 80% 97%)" />
            <stop offset="0.55" stopColor="hsl(var(--print-cloth))" />
            <stop offset="1" stopColor="hsl(33 62% 80%)" />
          </radialGradient>
        </defs>
        <path d={arch(0, 0)} fill="hsl(var(--print-madder))" />
        <path d={arch(9, 13)} fill="hsl(var(--print-marigold))" />
        <path d={arch(13, 19)} fill="hsl(var(--print-ground))" />
        <path d={arch(22, 32)} fill="url(#arch-light)" />
        <rect x="-14" y="550" width="428" height="9" rx="2" fill="hsl(var(--print-marigold))" />
        <rect x="-24" y="559" width="448" height="15" rx="3" fill="hsl(var(--print-madder))" />
      </svg>
      <Mandala className="absolute inset-x-0 top-[15%] mx-auto w-[54%] motion-safe:animate-[spin_90s_linear_infinite]" />
      <div className="absolute inset-x-[8%] top-[57%] flex flex-col items-center text-center text-[hsl(var(--print-ground))]">
        <Written greeting={greeting} className="text-[clamp(2.25rem,7dvh,3.75rem)] text-[hsl(var(--print-madder))]" />
        <Typed greeting={greeting} className="mt-[1.5dvh] rounded-full border border-[hsl(var(--print-ground)/0.25)] bg-white/70 px-4 py-1 text-base" />
        <span className="mt-[1.5dvh] text-sm opacity-75">{t(greeting.language)}</span>
      </div>
    </div>
  );
}

/** The same greeting as a strip above the form, for phones and tablets. */
export function GreetingBand({ className }: { className?: string }) {
  const greeting = useGreeting();
  return (
    <div aria-hidden className={cn("relative overflow-hidden bg-[hsl(var(--print-ground))] text-[hsl(var(--print-cloth))]", className)}>
      <PrintField className="opacity-[0.13]" />
      <div className="relative flex h-24 items-center justify-center gap-5 px-5">
        <Typed greeting={greeting} className="w-28 justify-end text-base opacity-90" />
        <span className="size-1.5 shrink-0 rotate-45 bg-[hsl(var(--print-marigold))]" />
        <Written greeting={greeting} className="w-36 text-3xl" />
      </div>
      <PrintBorder />
    </div>
  );
}
