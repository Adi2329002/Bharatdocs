"use client";

import { useEffect, useRef, useState } from "react";
import { type Editor, useEditorState } from "@tiptap/react";
import { ChevronDownIcon, ChevronUpIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSearch, moveSearch, replaceMatches, setSearch } from "@/extensions/search";
import { useT } from "@/lib/i18n";
import { useEditorStore } from "@/store/use-editor-store";

const iconButton = "flex size-8 shrink-0 items-center justify-center rounded hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

export function FindPanel({ editor }: { editor: Editor }) {
  const t = useT();
  const { findPanel, setFindPanel } = useEditorStore();
  const [query, setQuery] = useState(() => {
    const { from, to } = editor.state.selection;
    const selected = editor.state.doc.textBetween(from, to, "\n");
    return selected.includes("\n") || selected.length > 100 ? "" : selected;
  });
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const found = useEditorState({
    editor,
    selector: ({ editor }) => {
      const { matches, current } = getSearch(editor.state);
      return { count: matches.length, current };
    },
  });

  useEffect(() => setSearch(editor, query, matchCase), [editor, query, matchCase]);
  useEffect(() => input.current?.select(), [findPanel]);
  useEffect(() => () => { if (!editor.isDestroyed) setSearch(editor, "", false); }, [editor]);

  const close = () => {
    const { matches, current } = getSearch(editor.state);
    setFindPanel(null);
    // Leaves the cursor on what was found.
    if (matches[current]) editor.chain().setTextSelection(matches[current]).focus().run();
    else editor.commands.focus();
  };

  return (
    <div
      role="search"
      aria-label={t("Find in document")}
      onKeyDown={(e) => e.key === "Escape" && close()}
      className="absolute end-2 top-2 z-30 grid w-[min(23rem,calc(100%-1rem))] gap-2 rounded-lg border border-border bg-popover p-3 shadow-lg sm:end-5"
    >
      <div className="flex items-center gap-1">
        <Input
          ref={input}
          aria-label={t("Find")}
          placeholder={t("Find")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            moveSearch(editor, e.shiftKey ? -1 : 1);
          }}
          className="h-8"
        />
        <span role="status" className="w-16 shrink-0 text-center text-xs text-muted-foreground">{query && (found.count ? t("{n} of {total}", { n: found.current + 1, total: found.count }) : t("None"))}</span>
        <button type="button" aria-label={t("Previous")} disabled={!found.count} onClick={() => moveSearch(editor, -1)} className={iconButton}><ChevronUpIcon className="size-4" /></button>
        <button type="button" aria-label={t("Next")} disabled={!found.count} onClick={() => moveSearch(editor, 1)} className={iconButton}><ChevronDownIcon className="size-4" /></button>
        <button type="button" aria-label={t("Close")} onClick={close} className={iconButton}><XIcon className="size-4" /></button>
      </div>
      {findPanel === "replace" && (
        <div className="flex items-center gap-1">
          <Input aria-label={t("Replace with")} placeholder={t("Replace with")} value={replacement} onChange={(e) => setReplacement(e.target.value)} className="h-8" />
          <Button size="sm" variant="outline" disabled={!found.count} onClick={() => replaceMatches(editor, replacement, false)}>{t("Replace")}</Button>
          <Button size="sm" disabled={!found.count} onClick={() => toast.success(t("{n} replaced", { n: replaceMatches(editor, replacement, true) }))}>{t("All")}</Button>
        </div>
      )}
      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} className="accent-primary" /> {t("Match case")}</label>
        {findPanel === "find" && <button type="button" onClick={() => setFindPanel("replace")} className="text-primary hover:underline">{t("Replace...")}</button>}
      </div>
    </div>
  );
}
