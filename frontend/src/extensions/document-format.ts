import { type Editor, Extension, Node } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { t } from "@/lib/i18n";
import { useLanguageStore } from "@/store/use-language-store";

const PARAGRAPHS = ["paragraph", "heading"];

type Css = (value: unknown) => string | null;

/** Values can come from pasted pages or other people, so only numbers in a sensible range reach the page's styles. */
const measure = (property: string, unit: string, min: number, max: number): Css => (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? `${property}: ${Math.min(max, Math.max(min, number))}${unit}` : null;
};
const color = (property: string): Css => (value) => (/^#[0-9a-f]{6}$/i.test(String(value)) ? `${property}: ${value}` : null);
const oneOf = (...values: string[]) => (value: unknown) => values.includes(String(value));

/** An attribute kept as data-<name>, and shown through a style. */
const styled = (name: string, key: string, css: Css) => ({
  default: null,
  parseHTML: (element: HTMLElement) => element.getAttribute(`data-${name}`),
  renderHTML: (attributes: Record<string, unknown>) => {
    const style = attributes[key] == null ? null : css(attributes[key]);
    return style ? { [`data-${name}`]: attributes[key], style } : {};
  },
});

/** An attribute kept as data-<name>, with its looks in globals.css. */
const named = (name: string, key: string, isValid: (value: unknown) => boolean, keepOnSplit = true) => ({
  default: null,
  keepOnSplit,
  parseHTML: (element: HTMLElement) => element.getAttribute(`data-${name}`),
  renderHTML: (attributes: Record<string, unknown>) => (isValid(attributes[key]) ? { [`data-${name}`]: attributes[key] } : {}),
});

/** Paragraph, list, picture and table settings that TipTap does not have itself. */
export const DocumentFormat = Extension.create({
  name: "documentFormat",
  priority: 50, // After lists and tables, which have their own use for Tab

  addGlobalAttributes() {
    return [
      {
        types: PARAGRAPHS,
        attributes: {
          lineHeight: styled("line-height", "lineHeight", measure("line-height", "", 0.5, 5)),
          spaceBefore: styled("space-before", "spaceBefore", measure("margin-top", "pt", 0, 200)),
          spaceAfter: styled("space-after", "spaceAfter", measure("margin-bottom", "pt", 0, 200)),
          indent: styled("indent", "indent", measure("margin-left", "cm", 0, 12)),
          indentRight: styled("indent-right", "indentRight", measure("margin-right", "cm", 0, 12)),
          shading: styled("shading", "shading", color("background-color")),
          border: named("border", "border", oneOf("bottom", "top", "box")),
          styleName: named("style", "styleName", oneOf("title", "subtitle", "caption"), false),
        },
      },
      {
        types: ["bulletList", "orderedList"],
        attributes: {
          listStyle: styled("list-style", "listStyle", (value) => (/^[a-z-]{1,30}$/.test(String(value)) ? `list-style-type: ${value}` : null)),
        },
      },
      {
        types: ["tableCell", "tableHeader"],
        attributes: {
          background: styled("shading", "background", color("background-color")),
          verticalAlign: styled("vertical-align", "verticalAlign", (value) => (oneOf("top", "middle", "bottom")(value) ? `vertical-align: ${value}` : null)),
        },
      },
      {
        types: ["image"],
        attributes: {
          size: styled("size", "size", measure("width", "%", 5, 100)),
          align: named("align", "align", oneOf("left", "center", "right", "wrap-left", "wrap-right")),
        },
      },
    ];
  },

  addKeyboardShortcuts() {
    return {
      // Chromium does not manage these two by itself in text with columns.
      "Mod-Home": ({ editor }) => editor.commands.focus("start"),
      "Mod-End": ({ editor }) => editor.commands.focus("end"),
      // Shift+Tab still leaves the page for people who use only the keyboard.
      Tab: ({ editor }) =>
        editor.isActive("listItem") || editor.isActive("taskItem") || editor.commands.insertContent({ type: "text", text: "\t" }),
    };
  },
});

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  priority: 200, // Ctrl+Enter is a line break in TipTap and a page break in word processors
  parseHTML: () => [{ tag: "div[data-page-break]" }],
  renderHTML: () => ["div", { "data-page-break": "" }],
  addKeyboardShortcuts() {
    return {
      "Mod-Enter": ({ editor }) => {
        insertPageBreak(editor);
        return true; // Or a line break would be added as well
      },
    };
  },
});

export const insertPageBreak = (editor: Editor) =>
  editor
    .chain()
    .focus()
    .deleteSelection()
    .command(({ tr, state }) => {
      const { $from } = tr.selection;
      const pageBreak = state.schema.nodes.pageBreak.create();
      if ($from.depth === 1 && $from.parentOffset < $from.parent.content.size) {
        // In the middle of a paragraph, the rest of it moves to the next page.
        tr.split($from.pos).insert($from.pos + 1, pageBreak);
        tr.setSelection(TextSelection.create(tr.doc, $from.pos + 3));
      } else {
        const after = $from.depth ? $from.after(1) : $from.pos;
        tr.insert(after, [pageBreak, state.schema.nodes.paragraph.create()]);
        tr.setSelection(TextSelection.create(tr.doc, after + 2));
      }
      tr.scrollIntoView();
      return true;
    })
    .run();

export interface HeadingItem {
  level: number;
  text: string;
  pos: number;
}

export function getHeadings(editor: Editor) {
  const headings: HeadingItem[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading" && node.textContent.trim()) headings.push({ level: node.attrs.level, text: node.textContent, pos });
    return !node.isTextblock;
  });
  return headings;
}

export function goToHeading(editor: Editor, { pos }: HeadingItem) {
  editor.chain().setTextSelection(pos + 1).focus(undefined, { scrollIntoView: false }).run();
  (editor.view.nodeDOM(pos) as HTMLElement | null)?.scrollIntoView({ block: "start", behavior: "smooth" });
}

/** A list of the document's headings that keeps itself up to date. */
export const TableOfContents = Node.create({
  name: "tableOfContents",
  group: "block",
  atom: true,
  parseHTML: () => [{ tag: "div[data-toc]" }],
  renderHTML: () => ["div", { "data-toc": "" }],
  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement("div");
      dom.dataset.toc = "";
      let shown = "";
      const update = () => {
        const headings = getHeadings(editor);
        const name = t(headings.length ? "Contents" : "Contents: add headings and they will be listed here.");
        const key = JSON.stringify([name, headings]);
        if (key === shown) return;
        shown = key;
        const title = document.createElement("p");
        title.textContent = name;
        dom.replaceChildren(
          title,
          ...headings.map((heading) => {
            const link = document.createElement("a");
            link.href = "#";
            link.textContent = heading.text;
            link.dataset.level = String(heading.level);
            link.onclick = (event) => {
              event.preventDefault();
              goToHeading(editor, heading);
            };
            return link;
          }),
        );
      };
      update();
      editor.on("update", update);
      const stop = useLanguageStore.subscribe(update);
      return { dom, ignoreMutation: () => true, destroy: () => { editor.off("update", update); stop(); } };
    };
  },
});

/** A numbered mark in the text. The notes themselves are listed at the end of the document. */
export const Footnote = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({
    text: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-footnote"), renderHTML: ({ text }) => ({ "data-footnote": text, title: text }) },
  }),
  parseHTML: () => [{ tag: "sup[data-footnote]", priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => ["sup", HTMLAttributes],
  renderText: () => "",
});

export function getFootnotes(editor: Editor) {
  const notes: { text: string; pos: number }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "footnote") notes.push({ text: node.attrs.text, pos });
  });
  return notes;
}
