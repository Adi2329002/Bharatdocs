"use client";

import { type Editor, useEditorState } from "@tiptap/react";
import { getFootnotes } from "@/extensions/document-format";
import { ask } from "@/lib/ask";
import { t, useT } from "@/lib/i18n";

const askForNote = (title: string, action: string, text = "") =>
  ask({
    title,
    action,
    fields: [{ name: "text", label: t("Note"), defaultValue: text }],
    validate: ({ text }) => (text.trim() ? undefined : t("Write the note first.")),
  });

export async function insertFootnote(editor: Editor) {
  const answers = await askForNote(t("Insert footnote"), t("Insert"));
  if (!answers) return;
  // After the selected words, not in place of them.
  editor.chain().focus().insertContentAt(editor.state.selection.to, { type: "footnote", attrs: { text: answers.text.trim() } }).run();
}

export async function editFootnote(editor: Editor, pos: number) {
  const text = editor.state.doc.nodeAt(pos)?.attrs.text;
  const answers = await askForNote(t("Edit footnote"), t("Save"), text);
  if (!answers) return;
  // Someone else may have typed above it in the meantime.
  const notes = getFootnotes(editor).filter((note) => note.text === text);
  const note = notes.sort((a, b) => Math.abs(a.pos - pos) - Math.abs(b.pos - pos))[0];
  if (note) editor.view.dispatch(editor.state.tr.setNodeAttribute(note.pos, "text", answers.text.trim()));
}

export function FootnoteList({ editor }: { editor: Editor }) {
  const t = useT();
  const notes = useEditorState({ editor, selector: ({ editor }) => getFootnotes(editor) });
  if (!notes.length) return null;
  return (
    <ol aria-label={t("Footnotes")} className="footnotes">
      {notes.map((note, i) => (
        <li key={i}>
          <button type="button" title={t("Edit footnote")} className="text-start hover:underline" onClick={() => editFootnote(editor, note.pos)}>
            {note.text}
          </button>
        </li>
      ))}
    </ol>
  );
}
