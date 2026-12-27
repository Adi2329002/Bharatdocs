import { type Editor, Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { api } from "@/lib/api";
import { useLanguageStore } from "@/store/use-language-store";

/** The languages of each script. The first is used when another script is chosen for typing. */
const SCRIPTS: [RegExp, string[]][] = [
  [/^[\p{Script=Latin}'’]+$/u, ["en"]],
  [/^[\p{Script=Devanagari}\u200c\u200d]+$/u, ["hi", "mr", "ne", "sa"]],
  [/^[\p{Script=Bengali}\u200c\u200d]+$/u, ["bn", "as"]],
  [/^[\p{Script=Gujarati}\u200c\u200d]+$/u, ["gu"]],
  [/^[\p{Script=Tamil}\u200c\u200d]+$/u, ["ta"]],
  [/^[\p{Script=Telugu}\u200c\u200d]+$/u, ["te"]],
  [/^[\p{Script=Kannada}\u200c\u200d]+$/u, ["kn"]],
  [/^[\p{Script=Sinhala}\u200c\u200d]+$/u, ["si"]],
];
const WORD = /[\p{L}\p{M}\u200c\u200d'’]+/gu;
const IGNORED_KEY = "bharatdocs-ignored-words";
const BATCH = 1000;

const key = new PluginKey<DecorationSet>("spelling");
/** language + word → is it wrong? Kept while the app is open, so each word is asked about once. */
const known = new Map<string, boolean>();
const id = (language: string, word: string) => `${language}:${word}`;

export interface Misspelling {
  from: number;
  to: number;
  word: string;
  language: string;
}

function languageOf(word: string, chosen: string) {
  const languages = SCRIPTS.find(([pattern]) => pattern.test(word))?.[1];
  return languages && (languages.includes(chosen) ? chosen : languages[0]);
}

function readIgnored(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(IGNORED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function ignoreWord(editor: Editor, word: string) {
  localStorage.setItem(IGNORED_KEY, JSON.stringify([...readIgnored().add(word)]));
  void checkSpelling(editor);
}

function findWords(editor: Editor, languages: string[]) {
  const chosen = useLanguageStore.getState().language.code.split("-")[0];
  const ignored = readIgnored();
  const found: Misspelling[] = [];
  editor.state.doc.descendants((block, pos) => {
    if (!block.isTextblock) return true;
    if (block.type.name === "codeBlock") return false;
    const text = block.textBetween(0, block.content.size, undefined, "\ufffc");
    for (const { index, 0: match } of text.matchAll(WORD)) {
      const word = match.replace(/^['’]+|['’]+$/g, "");
      const start = index + match.indexOf(word);
      // Parts of addresses such as example.com, and numbers such as 5th, are not words.
      if (word.length < 2 || word.length > 60 || ignored.has(word)) continue;
      if (/[\p{N}@/\\_]/u.test((text[start - 1] ?? "") + (text[start + word.length] ?? "")) || /\.\p{L}/u.test(text.slice(start + word.length, start + word.length + 2)) || /\p{L}\./u.test(text.slice(Math.max(0, start - 2), start))) continue;
      const language = languageOf(word, chosen);
      if (language && languages.includes(language)) found.push({ from: pos + 1 + start, to: pos + 1 + start + word.length, word, language });
    }
    return false;
  });
  return found;
}

let languagesPromise: Promise<string[]> | undefined;
export const spellingLanguages = () =>
  (languagesPromise ??= api.spelling.languages().catch(() => {
    languagesPromise = undefined; // Ask again next time
    return [];
  }));

/** Checks the whole document, asking the server only about words not seen before. */
export async function checkSpelling(editor: Editor) {
  const languages = await spellingLanguages();
  if (editor.isDestroyed || !isOn(editor)) return;
  const unknown = new Map<string, Set<string>>();
  for (const { word, language } of findWords(editor, languages)) {
    if (known.has(id(language, word))) continue;
    if (!unknown.has(language)) unknown.set(language, new Set());
    unknown.get(language)!.add(word);
  }
  try {
    for (const [language, set] of unknown) {
      const words = [...set];
      for (let i = 0; i < words.length; i += BATCH) {
        const batch = words.slice(i, i + BATCH);
        const wrong = new Set(await api.spelling.check(language, batch));
        batch.forEach((word, n) => known.set(id(language, word), wrong.has(n)));
      }
    }
  } catch {
    // Without a connection the words stay unmarked, and are asked about after the next change.
  }
  if (editor.isDestroyed) return;
  // The text may have changed while waiting, so look again. Leave out the word that is still being typed.
  const { from, empty } = editor.state.selection;
  const wrong = isOn(editor)
    ? findWords(editor, languages).filter((item) => known.get(id(item.language, item.word)) && !(editor.isFocused && empty && item.to === from))
    : [];
  const decorations = wrong.map((item) => Decoration.inline(item.from, item.to, { class: "misspelled" }, { misspelling: item }));
  editor.view.dispatch(editor.state.tr.setMeta(key, DecorationSet.create(editor.state.doc, decorations)).setMeta("addToHistory", false));
}

const isOn = (editor: Editor) => (editor.storage as unknown as Record<string, { isOn: boolean }>).spelling.isOn;

export function setSpelling(editor: Editor, on: boolean) {
  (editor.storage as unknown as Record<string, { isOn: boolean }>).spelling.isOn = on;
  if (on) void checkSpelling(editor);
  else editor.view.dispatch(editor.state.tr.setMeta(key, DecorationSet.empty).setMeta("addToHistory", false));
}

export function misspellingAt(editor: Editor, pos: number): Misspelling | null {
  const [found] = key.getState(editor.state)?.find(pos, pos) ?? [];
  return found ? { ...(found.spec as { misspelling: Misspelling }).misspelling, from: found.from, to: found.to } : null;
}

export const Spelling = Extension.create({
  name: "spelling",
  addStorage: () => ({ isOn: false }),
  addProseMirrorPlugins() {
    const { editor } = this;
    let timer: ReturnType<typeof setTimeout>;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => !editor.isDestroyed && void checkSpelling(editor), 700);
    };
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, marks) => tr.getMeta(key) ?? marks.map(tr.mapping, tr.doc),
        },
        props: { decorations: (state) => key.getState(state) },
        view: () => {
          const stop = useLanguageStore.subscribe(later);
          return {
            update: (view, previous) => {
              const moved = !view.state.selection.eq(previous.selection);
              if (isOn(editor) && (moved || !view.state.doc.eq(previous.doc))) later();
            },
            destroy: () => {
              clearTimeout(timer);
              stop();
            },
          };
        },
      }),
    ];
  },
});
