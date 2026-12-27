import { Extension } from "@tiptap/core";
import { transliterate } from "@/lib/transliterate";
import { useLanguageStore } from "@/store/use-language-store";

/** On Space, rewrites the word just typed in English letters in the chosen language's script. */
export const IndicTransliteration = Extension.create({
  name: "indicTransliteration",

  addKeyboardShortcuts() {
    return {
      Space: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if (!empty || editor.isActive("code") || editor.isActive("codeBlock")) return false;

        const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
        const word = textBefore.match(/\S+$/)?.[0];
        const result = word && transliterate(word, useLanguageStore.getState().language.code);
        if (!result) return false;

        return editor.commands.command(({ tr }) => {
          tr.insertText(`${result} `, $from.pos - word.length, $from.pos);
          return true;
        });
      },
    };
  },
});
