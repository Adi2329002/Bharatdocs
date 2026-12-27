import type { Editor } from "@tiptap/react";
import type { Transaction } from "@tiptap/pm/state";
import { api } from "@/lib/api";

const LEAF = "\ufffc";
/** Small requests give early progress and stay far below the time limits of proxies such as Cloudflare's. */
const REQUEST_CHARACTERS = 1_500;

/** English for an Indian language; anything else for English. */
function isForeign(text: string, languageCode: string) {
  const letters = text.match(/\p{L}/gu) ?? [];
  const latin = letters.filter((letter) => /[a-z]/i.test(letter)).length;
  return languageCode === "en-IN" ? letters.length > latin : latin * 2 > letters.length;
}

interface Piece {
  from: number;
  to: number;
  text: string;
}

/**
 * Remembers where a piece of text is while the document changes. An edit by someone else can redraw the whole
 * document, which loses the place; then the text is looked up again, if it is there only once.
 */
export function trackPieces(editor: Editor, pieces: Piece[]) {
  const places = pieces.map((piece) => ({ ...piece }));
  const onTransaction = ({ transaction }: { transaction: Transaction }) => {
    if (!transaction.docChanged) return;
    for (const place of places) {
      place.from = transaction.mapping.map(place.from, 1);
      place.to = Math.max(place.from, transaction.mapping.map(place.to, -1));
    }
  };
  editor.on("transaction", onTransaction);

  const find = ({ from, to, text }: Piece) => {
    const { doc } = editor.state;
    if (to <= doc.content.size && doc.textBetween(from, to, "\n", LEAF) === text) return { from, to };
    const found: number[] = [];
    doc.descendants((node, position) => {
      if (!node.isTextblock) return;
      const content = node.textBetween(0, node.content.size, undefined, LEAF);
      for (let at = content.indexOf(text); at >= 0; at = content.indexOf(text, at + 1)) found.push(position + 1 + at);
    });
    return found.length === 1 ? { from: found[0], to: found[0] + text.length } : null;
  };

  return {
    places,
    /** Leaves text alone that was changed in the meantime. */
    replace(index: number, translated: string) {
      const place = translated && find(places[index]);
      if (place) editor.commands.command(({ tr }) => !!tr.insertText(translated, place.from, place.to));
    },
    stop: () => void editor.off("transaction", onTransaction),
  };
}

/** The text of each paragraph, heading and table cell, cut at pictures and other things inside it. */
function findPieces(editor: Editor, from: number, to: number, languageCode: string) {
  const pieces: Piece[] = [];
  editor.state.doc.nodesBetween(from, to, (node, position) => {
    if (!node.isTextblock) return true;
    if (node.type.spec.code) return false;
    const start = Math.max(from, position + 1);
    const end = Math.min(to, position + 1 + node.content.size);
    const content = editor.state.doc.textBetween(start, Math.max(start, end), undefined, LEAF);
    for (const match of content.matchAll(/[^\ufffc]+/g)) {
      const text = match[0].trim();
      const at = start + match.index + match[0].indexOf(text);
      if (isForeign(text, languageCode)) pieces.push({ from: at, to: at + text.length, text });
    }
    return false;
  });
  return pieces;
}

/** Translates in place, so headings, lists, tables and pictures stay. Returns false when there was nothing to do. */
export async function translateRange(editor: Editor, from: number, to: number, languageCode: string, onProgress: (share: number) => void) {
  const pieces = findPieces(editor, from, to, languageCode);
  if (!pieces.length) return false;
  const tracked = trackPieces(editor, pieces);
  try {
    for (let start = 0; start < pieces.length; ) {
      let end = start;
      let characters = 0;
      do characters += pieces[end++].text.length;
      while (end < pieces.length && characters + pieces[end].text.length <= REQUEST_CHARACTERS);
      const { texts } = await api.ai.translate(pieces.slice(start, end).map(({ text }) => text), languageCode);
      if (editor.isDestroyed) return true;
      texts.forEach((text, i) => tracked.replace(start + i, text));
      start = end;
      onProgress(start / pieces.length);
    }
  } finally {
    tracked.stop();
  }
  return true;
}
