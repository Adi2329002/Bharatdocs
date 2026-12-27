import { Extension, type Editor } from "@tiptap/core";
import type { Editor as ReactEditor } from "@tiptap/react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { trackPieces } from "@/lib/translate-document";
import { transliterate } from "@/lib/transliterate";
import { useLanguageStore } from "@/store/use-language-store";
import { typingFor, useTypingStore } from "@/store/use-typing-store";

/** The English at the end of the text: everything after the last letter of another script. */
const ENGLISH_END = /(?:[^\p{L}\p{M}\ufffc]|\p{Script=Latin})+$/u;

const textBeforeCursor = ({ state }: Editor) => {
  const { $from } = state.selection;
  return $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
};

/** Rewrites English as it is typed: each word in the language's letters, or each sentence in the language itself. */
export const IndicTyping = Extension.create({
  name: "indicTyping",

  addStorage() {
    return { waiting: [] as { place: { to: number } }[] };
  },

  addKeyboardShortcuts() {
    const typing = () => typingFor(useTypingStore.getState(), useLanguageStore.getState().language.code);
    const isWriting = () => this.editor.state.selection.empty && !this.editor.isActive("code") && !this.editor.isActive("codeBlock");

    const translateSentence = async () => {
      const editor = this.editor as ReactEditor;
      const { $from } = editor.state.selection;
      const waiting: { place: { to: number } }[] = this.storage.waiting;
      // A sentence that is still being translated is English too, so start after it.
      const blockStart = $from.start();
      const start = Math.max(blockStart, ...waiting.map(({ place }) => place.to).filter((to) => to <= $from.pos));
      const before = textBeforeCursor(editor).slice(start - blockStart);
      const english = before.match(ENGLISH_END)?.[0].replace(/^[\s.,!?;:।॥۔]+/, "").trimEnd() ?? "";
      if (!/[a-z]/i.test(english)) return;

      const from = $from.pos - (before.length - before.lastIndexOf(english));
      const tracked = trackPieces(editor, [{ from, to: from + english.length, text: english }]);
      const entry = { place: tracked.places[0] };
      waiting.push(entry);
      try {
        const { texts } = await api.ai.translate([english], useLanguageStore.getState().language.code);
        if (!editor.isDestroyed) tracked.replace(0, texts[0]);
      } catch (error) {
        toast.error(errorMessage(error), { id: "typing" });
      } finally {
        tracked.stop();
        waiting.splice(waiting.indexOf(entry), 1);
      }
    };

    return {
      Space: ({ editor }) => {
        if (!isWriting()) return false;
        const mode = typing();
        const textBefore = textBeforeCursor(editor);
        if (mode === "translate" && /[.!?]["'”’)]*$/.test(textBefore)) void translateSentence();
        if (mode !== "letters") return false;

        const { $from } = editor.state.selection;
        const word = textBefore.match(/\S+$/)?.[0];
        const result = word && transliterate(word, useLanguageStore.getState().language.code);
        if (!result) return false;
        return editor.commands.command(({ tr }) => !!tr.insertText(`${result} `, $from.pos - word.length, $from.pos));
      },
      Enter: () => {
        if (isWriting() && typing() === "translate") void translateSentence();
        return false;
      },
    };
  },
});
