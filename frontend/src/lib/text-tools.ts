import type { Editor } from "@tiptap/core";
import type { Mark, Node as ProseMirrorNode } from "@tiptap/pm/model";

const words = (text: string, change: (word: string) => string) => text.replace(/[\p{L}\p{M}\p{N}'’]+/gu, change);
const capital = (word: string) => {
  const [first = "", ...rest] = Array.from(word);
  return first.toUpperCase() + rest.join("").toLowerCase();
};

export const CASES = {
  "Sentence case.": (text: string) => text.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase()),
  lowercase: (text: string) => text.toLowerCase(),
  UPPERCASE: (text: string) => text.toUpperCase(),
  "Capitalize Each Word": (text: string) => words(text, capital),
  "tOGGLE cASE": (text: string) => Array.from(text, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(""),
};

export function changeCase(editor: Editor, change: (text: string) => string) {
  const { state } = editor;
  const { from, to } = state.selection;
  const pieces: { from: number; to: number; text: string; marks: readonly Mark[] }[] = [];
  state.doc.nodesBetween(from, to, (block, blockPos) => {
    if (!block.isTextblock) return true;
    // The whole paragraph is changed as one text, because a word can be half bold.
    const start = Math.max(from, blockPos + 1) - blockPos - 1;
    const end = Math.min(to, blockPos + 1 + block.content.size) - blockPos - 1;
    const before = block.textBetween(start, end, undefined, "\ufffc");
    const after = change(before);
    if (after.length !== before.length) return false; // A few letters, such as ß, change length. Leave those alone.
    block.forEach((node, offset) => {
      const a = Math.max(start, offset);
      const b = Math.min(end, offset + node.nodeSize);
      if (node.isText && a < b) pieces.push({ from: blockPos + 1 + a, to: blockPos + 1 + b, text: after.slice(a - start, b - start), marks: node.marks });
    });
    return false;
  });
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      for (const piece of pieces) tr.replaceWith(piece.from, piece.to, state.schema.text(piece.text, piece.marks));
      return true;
    })
    .setTextSelection({ from, to })
    .run();
}

/** Sorts the selected paragraphs or list items. With only a cursor in a list, sorts the whole list. */
export function sortSelection(editor: Editor, direction: 1 | -1) {
  return editor
    .chain()
    .focus()
    .command(({ tr }) => {
      const { $from, $to, empty } = tr.selection;
      for (let depth = $from.sharedDepth($to.pos); depth >= 0; depth--) {
        const parent = $from.node(depth);
        if (parent.isTextblock) continue;
        if (/^table/.test(parent.type.name) && parent.type.name !== "tableOfContents") return false; // Would mix up the columns
        const isWholeList = empty && /List$/.test(parent.type.name);
        const start = isWholeList ? 0 : $from.index(depth);
        const end = isWholeList ? parent.childCount : $to.indexAfter(depth);
        if (end - start < 2) continue;

        const { compare } = new Intl.Collator(undefined, { numeric: true });
        const nodes: ProseMirrorNode[] = [];
        for (let i = start; i < end; i++) nodes.push(parent.child(i));
        nodes.sort((a, b) => direction * compare(a.textContent.trim(), b.textContent.trim()));
        tr.replaceWith($from.posAtIndex(start, depth), $from.posAtIndex(end, depth), nodes);
        return true;
      }
      return false;
    })
    .run();
}
