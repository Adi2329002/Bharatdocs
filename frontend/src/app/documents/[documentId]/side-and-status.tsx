"use client";

import { type Editor, useEditorState } from "@tiptap/react";
import { MinusIcon, PlusIcon, XIcon } from "lucide-react";
import { getHeadings, goToHeading } from "@/extensions/document-format";
import { useT } from "@/lib/i18n";
import { useEditorStore } from "@/store/use-editor-store";
import { LanguageSelect } from "@/components/language-select";

/** The list of headings on the left, to move around a long document. */
export function NavigationPane({ editor }: { editor: Editor }) {
  const t = useT();
  const toggleNavigation = useEditorStore((state) => state.toggleNavigation);
  const headings = useEditorState({ editor, selector: ({ editor }) => getHeadings(editor) });
  return (
    <nav aria-label={t("Headings")} className="absolute inset-y-0 start-0 z-20 flex w-64 shrink-0 flex-col border-e border-border bg-card sm:static">
      <div className="flex items-center justify-between py-2 ps-4 pe-2">
        <h2 className="text-sm font-semibold">{t("Navigation")}</h2>
        <button type="button" aria-label={t("Close navigation")} onClick={toggleNavigation} className="flex size-7 items-center justify-center rounded hover:bg-muted max-sm:size-10"><XIcon className="size-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {headings.map((heading, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goToHeading(editor, heading)}
            style={{ paddingInlineStart: heading.level * 12 - 4 }}
            className="block w-full truncate rounded py-1.5 pe-2 text-start text-sm hover:bg-muted"
          >
            {heading.text}
          </button>
        ))}
        {!headings.length && <p className="px-2 text-sm text-muted-foreground">{t("Headings you add to the document are listed here.")}</p>}
      </div>
    </nav>
  );
}

/** Text without spaces between words is rare in the supported languages, so spaces separate the words. */
const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

export function StatusBar({ editor }: { editor: Editor }) {
  const t = useT();
  const { zoom, setZoom } = useEditorStore();
  const { words, characters, selected } = useEditorState({
    editor,
    selector: ({ editor }) => {
      const { from, to, empty } = editor.state.selection;
      const { characterCount } = editor.storage;
      return {
        words: characterCount.words(),
        characters: characterCount.characters(),
        selected: empty ? null : countWords(editor.state.doc.textBetween(from, to, " ")),
      };
    },
  });
  const button = "flex size-6 max-sm:size-9 items-center justify-center rounded hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <footer className="flex h-8 shrink-0 items-center gap-4 max-sm:h-10 border-t border-border bg-card px-3 text-xs text-muted-foreground print:hidden sm:px-4">
      <span className="whitespace-nowrap">{selected !== null ? t("{selected} of {n} words", { selected, n: words }) : t(words === 1 ? "{n} word" : "{n} words", { n: words })}</span>
      <span className="whitespace-nowrap max-sm:hidden">{t("{n} characters", { n: characters })}</span>
      <LanguageSelect className="h-6 border-transparent max-sm:h-9" />
      <div className="ms-auto flex items-center gap-1">
        <button type="button" aria-label={t("Zoom out")} onClick={() => setZoom(zoom - 10)} className={button}><MinusIcon className="size-3.5" /></button>
        <input type="range" aria-label={t("Zoom")} min={50} max={200} step={10} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-28 accent-primary max-sm:hidden" />
        <button type="button" aria-label={t("Zoom in")} onClick={() => setZoom(zoom + 10)} className={button}><PlusIcon className="size-3.5" /></button>
        <button type="button" title={t("Back to 100%")} onClick={() => setZoom(100)} className="w-10 rounded text-end hover:underline">{zoom}%</button>
      </div>
    </footer>
  );
}
