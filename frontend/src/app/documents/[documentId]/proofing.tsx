"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon, SpellCheckIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { findMatches } from "@/extensions/search";
import { ignoreWord, type Misspelling, misspellingAt, setSpelling } from "@/extensions/spelling";
import { api, errorText, type Mistake } from "@/lib/api";
import { t as translateNow, useLanguage, useT } from "@/lib/i18n";
import { useEditorStore } from "@/store/use-editor-store";

const item = "block w-full rounded px-2 py-1.5 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none";

/** Shows suggestions when an underlined word is clicked. */
export function SpellingHelper({ editor }: { editor: Editor }) {
  const t = useT();
  const isSpellingOn = useEditorStore((state) => state.isSpellingOn);
  const [chosen, setChosen] = useState<(Misspelling & { x: number; y: number }) | null>(null);
  const { data: suggestions, isError } = useQuery({
    queryKey: ["spelling", chosen?.language, chosen?.word],
    queryFn: () => api.spelling.suggest(chosen!.language, chosen!.word),
    enabled: !!chosen,
    staleTime: Infinity,
  });

  useEffect(() => setSpelling(editor, isSpellingOn), [editor, isSpellingOn]);

  useEffect(() => {
    const { dom } = editor.view;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const mark = target.closest(".misspelled");
      if (!mark || !editor.state.selection.empty) return;
      const pos = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
      const found = pos === undefined ? null : misspellingAt(editor, pos);
      const box = mark.getBoundingClientRect();
      if (found) setChosen({ ...found, x: box.left, y: box.bottom });
    };
    dom.addEventListener("click", onClick);
    return () => dom.removeEventListener("click", onClick);
  }, [editor]);

  const replace = (text: string) => {
    if (!chosen) return;
    setChosen(null);
    // Someone else may have changed the text while the menu was open.
    if (editor.state.doc.textBetween(chosen.from, Math.min(chosen.to, editor.state.doc.content.size)) !== chosen.word) return;
    editor.chain().focus().command(({ tr }) => !!tr.insertText(text, chosen.from, chosen.to)).run();
  };

  return (
    <Popover open={!!chosen} onOpenChange={(open) => !open && setChosen(null)}>
      <PopoverAnchor asChild><span aria-hidden className="pointer-events-none fixed" style={{ left: chosen?.x, top: chosen?.y }} /></PopoverAnchor>
      <PopoverContent align="start" className="w-56 p-1" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => { e.preventDefault(); editor.commands.focus(); }}>
        {suggestions?.map((text) => <button key={text} type="button" onClick={() => replace(text)} className={`${item} font-medium`}>{text}</button>)}
        {!suggestions?.length && <p className="px-2 py-1.5 text-sm text-muted-foreground">{t(suggestions || isError ? "No suggestions" : "Looking...")}</p>}
        <div className="my-1 h-px bg-border" />
        <button type="button" className={item} onClick={() => { if (chosen) ignoreWord(editor, chosen.word); setChosen(null); }}>{t("Always ignore this word")}</button>
      </PopoverContent>
    </Popover>
  );
}

const PIECE = 3000; // Letters per question to the model
const MAX_PIECES = 15; // The server allows 20 AI requests a minute

/** Whole paragraphs, joined into pieces short enough for the model. */
function pieces(editor: Editor) {
  const { from, to, empty } = editor.state.selection;
  const text = empty ? editor.getText({ blockSeparator: "\n" }) : editor.state.doc.textBetween(from, to, "\n");
  const result: string[] = [];
  for (const line of text.split("\n").filter((line) => line.trim())) {
    for (let i = 0; i < line.length; i += PIECE) {
      const part = line.slice(i, i + PIECE);
      const last = result.at(-1);
      if (last && last.length + part.length < PIECE) result[result.length - 1] = `${last}\n${part}`;
      else result.push(part);
    }
  }
  return result;
}

/** Spelling, grammar and punctuation for every language, checked by the AI model when asked. */
export function GrammarPanel({ editor }: { editor: Editor }) {
  const t = useT();
  const toggleGrammar = useEditorStore((state) => state.toggleGrammar);
  const { language } = useLanguage();
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [status, setStatus] = useState<"ready" | "checking" | "done">("ready");
  const [error, setError] = useState("");
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);

  const check = async () => {
    const all = pieces(editor);
    if (!all.length) return toast.info(t("There is no text to check."));
    const thisRun = ++run.current;
    setMistakes([]);
    setError("");
    setStatus("checking");
    if (all.length > MAX_PIECES) toast.info(t("This is a long document, so only the first part is checked. Select a later part to check that."));
    try {
      for (const piece of all.slice(0, MAX_PIECES)) {
        const found = await api.ai.proofread(piece, language.name);
        if (thisRun !== run.current) return;
        setMistakes((earlier) => [...earlier, ...found]);
      }
      setStatus("done");
    } catch (e) {
      if (thisRun !== run.current) return;
      setError(errorText(e));
      setStatus("ready");
    }
  };

  const drop = (mistake: Mistake) => setMistakes((all) => all.filter((one) => one !== mistake));
  const find = ({ wrong }: Mistake) => findMatches(editor.state.doc, wrong, true)[0];
  const show = (mistake: Mistake) => {
    const place = find(mistake);
    if (place) editor.chain().setTextSelection(place).focus().scrollIntoView().run();
  };
  const correct = (mistake: Mistake) => {
    const place = find(mistake);
    if (place) editor.chain().focus().command(({ tr }) => { if (mistake.right) tr.insertText(mistake.right, place.from, place.to); else tr.delete(place.from, place.to); return true; }).run();
    else toast.info(translateNow("That text has changed since the check."));
    drop(mistake);
  };

  return (
    <aside aria-label={t("Spelling and grammar")} className="absolute inset-0 z-30 flex flex-col border-s border-border bg-card sm:static sm:h-full sm:w-[350px] sm:shrink-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-semibold"><SpellCheckIcon className="size-4 text-primary" /> {t("Spelling and grammar")}</h2>
        <button type="button" aria-label={t("Close")} onClick={toggleGrammar} className="flex size-7 items-center justify-center rounded hover:bg-muted"><XIcon className="size-4" /></button>
      </div>
      <div className="grid gap-2 border-b border-border p-4">
        <p className="text-sm text-muted-foreground">{t("Checks your text as {language}. Change the language in the bar at the bottom. Select a part to check only that.", { language: language.nativeName })}</p>
        <Button onClick={check} disabled={status === "checking"}>{t(status === "checking" ? "Checking..." : "Check now")}</Button>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{t(error)}</p>}
      </div>
      <ul className="flex-1 space-y-2 overflow-y-auto p-4">
        {mistakes.map((mistake, i) => (
          <li key={i} className="rounded-lg border border-border p-3">
            <button type="button" onClick={() => show(mistake)} title={t("Show in the document")} className="block w-full text-start">
              <span className="text-red-700 line-through dark:text-red-400">{mistake.wrong}</span> <span className="font-semibold">{mistake.right || t("(remove)")}</span>
              <span className="block text-xs text-muted-foreground">{mistake.why}</span>
            </button>
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={() => correct(mistake)}>{t("Correct")}</Button>
              <Button size="sm" variant="outline" onClick={() => drop(mistake)}>{t("Ignore")}</Button>
            </div>
          </li>
        ))}
        {status === "done" && !mistakes.length && <li className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground"><CheckIcon className="size-4 text-primary" /> {t("Nothing left to correct.")}</li>}
      </ul>
    </aside>
  );
}
