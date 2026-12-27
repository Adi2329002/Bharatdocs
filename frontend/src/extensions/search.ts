import { type Editor, Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { type EditorState, Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

interface Match {
  from: number;
  to: number;
}
interface SearchState {
  query: string;
  matchCase: boolean;
  matches: Match[];
  current: number;
}

const key = new PluginKey<SearchState>("search");
const EMPTY: SearchState = { query: "", matchCase: false, matches: [], current: 0 };

export function findMatches(doc: ProseMirrorNode, query: string, matchCase: boolean) {
  const matches: Match[] = [];
  if (!query) return matches;
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), matchCase ? "gu" : "giu");
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // Pictures and other one-place items become one character, so places in the text and in the document agree.
    const text = node.textBetween(0, node.content.size, undefined, "\ufffc");
    for (const { index, 0: found } of text.matchAll(pattern)) matches.push({ from: pos + 1 + index, to: pos + 1 + index + found.length });
    return false;
  });
  return matches;
}

/** Marks everything found. The search itself is run with the functions below. */
export const Search = Extension.create({
  name: "search",
  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key,
        state: {
          init: () => EMPTY,
          apply(tr, previous) {
            const change = tr.getMeta(key) as Partial<SearchState> | undefined;
            if (!change && (!tr.docChanged || !previous.query)) return previous;
            const next = { ...previous, ...change };
            if (tr.docChanged || (change && !("current" in change))) next.matches = findMatches(tr.doc, next.query, next.matchCase);
            if (change && !("current" in change)) {
              const nearest = next.matches.findIndex((match) => match.from >= tr.selection.from);
              next.current = Math.max(0, nearest);
            }
            next.current = Math.min(next.current, Math.max(0, next.matches.length - 1));
            return next;
          },
        },
        props: {
          decorations(state) {
            const { matches, current } = key.getState(state)!;
            return DecorationSet.create(
              state.doc,
              matches.map(({ from, to }, i) => Decoration.inline(from, to, { class: i === current ? "search-match search-current" : "search-match" })),
            );
          },
        },
      }),
    ];
  },
});

export const getSearch = (state: EditorState) => key.getState(state) ?? EMPTY;

function change(editor: Editor, meta: Partial<SearchState>) {
  editor.view.dispatch(editor.state.tr.setMeta(key, meta).setMeta("addToHistory", false));
  editor.view.dom.querySelector(".search-current")?.scrollIntoView({ block: "center" });
}

export const setSearch = (editor: Editor, query: string, matchCase: boolean) => change(editor, { query, matchCase });

export function moveSearch(editor: Editor, step: 1 | -1) {
  const { matches, current } = getSearch(editor.state);
  if (matches.length) change(editor, { current: (current + step + matches.length) % matches.length });
}

export function replaceMatches(editor: Editor, replacement: string, all: boolean) {
  const { matches, current } = getSearch(editor.state);
  const chosen = all ? matches : matches.slice(current, current + 1);
  const { tr } = editor.state;
  // From the end, so that earlier places stay where they are.
  for (const { from, to } of [...chosen].reverse()) {
    if (replacement) tr.insertText(replacement, from, to);
    else tr.delete(from, to);
  }
  if (chosen.length) {
    editor.view.dispatch(tr);
    // Without this, a replacement that contains the search text would be found again next.
    if (!all) {
      const next = getSearch(editor.state).matches.findIndex((match) => match.from >= chosen[0].from + replacement.length);
      change(editor, { current: Math.max(0, next) });
    }
  }
  return chosen.length;
}
