"use client";

import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-telugu/400.css";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Words about writing: word, story, language, pen, poem, letter. */
const SCRIPTS = [
  { lang: "hi", font: '"Noto Sans Devanagari"', letters: ["अ", "क", "ह", "ज्ञ"], words: ["शब्द", "कहानी", "भाषा", "कलम", "कविता", "अक्षर"] },
  { lang: "bn", font: '"Noto Sans Bengali"', letters: ["অ", "ক", "হ", "ঋ"], words: ["শব্দ", "গল্প", "ভাষা", "কলম", "কবিতা", "অক্ষর"] },
  { lang: "ta", font: '"Noto Sans Tamil"', letters: ["அ", "க", "ழ", "ஐ"], words: ["சொல்", "கதை", "மொழி", "பேனா", "கவிதை", "எழுத்து"] },
  { lang: "te", font: '"Noto Sans Telugu"', letters: ["అ", "క", "ఋ", "హ"], words: ["పదం", "కథ", "భాష", "కలం", "కవిత", "అక్షరం"] },
];
const COLORS = ["--primary", "--print-madder", "--print-marigold"];
const PER_SIDE = 8;

function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Letters and words take turns, and so do the scripts, so every mix looks balanced. */
function pickItems() {
  const scripts = shuffle(SCRIPTS).map((s) => ({ ...s, letters: shuffle(s.letters), words: shuffle(s.words) }));
  return Array.from({ length: PER_SIDE * 2 }, (_, i) => {
    const script = scripts[i % scripts.length];
    const round = Math.floor(i / scripts.length);
    const isLetter = (i + round) % 2 === 0;
    return {
      text: (isLetter ? script.letters : script.words)[round],
      isLetter,
      lang: script.lang,
      font: script.font,
      color: COLORS[i % COLORS.length],
      shift: Math.random(),
    };
  });
}

/**
 * Faint letters and words in the empty space on both sides of a centred column.
 * A new mix is picked on every visit. Sides too narrow for a word stay empty (see globals.css).
 */
export function ScriptMargins({ contentWidth, className }: { contentWidth: number; className?: string }) {
  const [items] = useState(pickItems);
  return (
    <div aria-hidden className={cn("pointer-events-none select-none overflow-hidden print:hidden", className)}>
      {[0, 1].map((side) => (
        <div
          key={side}
          className={cn("script-margin absolute inset-y-0", side === 0 ? "left-0" : "right-0")}
          style={{ width: `max(0px, calc(50% - ${contentWidth / 2}px))` }}
        >
          <div className="flex h-full flex-col justify-around px-4">
            {items.slice(side * PER_SIDE, (side + 1) * PER_SIDE).map((item, i) => (
              <div key={i} className="flex leading-tight">
                <span style={{ flexGrow: item.shift }} />
                <span
                  lang={item.lang}
                  className={cn("whitespace-nowrap", item.isLetter ? "script-letter" : "script-word")}
                  style={{ fontFamily: `${item.font}, sans-serif`, color: `hsl(var(${item.color}))` }}
                >
                  {item.text}
                </span>
                <span style={{ flexGrow: 1 - item.shift }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
