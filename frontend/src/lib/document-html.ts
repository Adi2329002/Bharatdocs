import type { Editor } from "@tiptap/core";
import { t } from "@/lib/i18n";
import { pageDimensions, type PageSettings } from "./page-settings";

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The document as HTML, with the parts filled in that the editor normally shows live: contents and footnotes. */
export function documentHtml(editor: Editor) {
  const page = new DOMParser().parseFromString(editor.getHTML(), "text/html");
  const { body } = page;

  const headings = [...body.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((heading) => heading.textContent?.trim());
  const contents = body.querySelectorAll("div[data-toc]");
  if (contents.length) {
    headings.forEach((heading, i) => (heading.id = `heading-${i + 1}`));
    for (const list of contents) {
      const title = page.createElement("p");
      title.textContent = t("Contents");
      list.replaceChildren(
        title,
        ...headings.map((heading) => {
          const link = page.createElement("a");
          link.href = `#${heading.id}`;
          link.textContent = heading.textContent;
          link.dataset.level = heading.tagName[1];
          return link;
        }),
      );
    }
  }

  const notes = [...body.querySelectorAll<HTMLElement>("sup[data-footnote]")];
  if (notes.length) {
    const list = page.createElement("ol");
    list.className = "footnotes";
    for (const note of notes) {
      const item = page.createElement("li");
      item.textContent = note.dataset.footnote ?? "";
      list.append(item);
    }
    body.append(list);
  }
  return body.innerHTML;
}

const DOWNLOAD_CSS = `
body { font-family: sans-serif; line-height: 1.5; margin: 0 auto; box-sizing: border-box; overflow-wrap: break-word; }
p { margin: 0; min-height: 1.5em; white-space: pre-wrap; }
table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid #999; padding: 6px 8px; text-align: left; vertical-align: top; }
img { display: block; max-width: 100%; }
img[data-align=center] { margin: auto; } img[data-align=right] { margin-left: auto; }
img[data-align=wrap-left] { float: left; margin: 0 1em 1em 0; } img[data-align=wrap-right] { float: right; margin: 0 0 1em 1em; }
blockquote { border-left: 3px solid #999; margin-left: 0; padding-left: 1em; }
[data-style=title] { font-size: 2em; font-weight: 600; } [data-style=subtitle] { font-size: 1.3em; color: #555; } [data-style=caption] { font-size: .85em; font-style: italic; text-align: center; }
[data-border=bottom] { border-bottom: 1px solid; } [data-border=top] { border-top: 1px solid; } [data-border=box] { border: 1px solid; padding: 4px 8px; }
[data-toc] a { display: block; } [data-toc] a[data-level="2"] { margin-left: 1.5em; } [data-toc] a[data-level="3"] { margin-left: 3em; } [data-toc] a[data-level="4"] { margin-left: 4.5em; }
body { counter-reset: footnote; } sup[data-footnote]::after { counter-increment: footnote; content: counter(footnote); } .footnotes { border-top: 1px solid #999; margin-top: 2em; font-size: .85em; }
ul[data-type=taskList] { list-style: none; padding: 0; } ul[data-type=taskList] li { display: flex; gap: .5em; }
[data-page-break] { break-after: page; }
`;

/** A web page that looks right on its own. */
export function downloadableHtml(editor: Editor, title: string, settings: PageSettings) {
  const { width, vertical, horizontal } = pageDimensions(settings);
  const page = `body { max-width: ${width}mm; padding: ${vertical}mm ${horizontal}mm; ${settings.columns > 1 ? `column-count: ${settings.columns};` : ""} ${settings.color ? `background: ${settings.color};` : ""} }`;
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title><style>${DOWNLOAD_CSS}${page}</style></head><body>${documentHtml(editor)}</body></html>`;
}

/** Prints from a hidden frame that uses this app's own styles and fonts, so paper matches the screen. */
export function printDocument(editor: Editor, title: string, settings: PageSettings) {
  const { width, height, vertical, horizontal } = pageDimensions(settings);
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((element) => element.outerHTML).join("");
  const frame = document.createElement("iframe");
  frame.title = t("Print");
  frame.className = "print-frame";
  frame.srcdoc = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escapeHtml(title)}</title>${styles}<style>
    @page { size: ${width}mm ${height}mm; margin: ${vertical}mm ${horizontal}mm; }
    html { background: ${settings.color ?? "#fff"} !important; } body { background: none !important; }
    ${settings.columns > 1 ? `.tiptap { column-count: ${settings.columns}; }` : ""}
  </style></head><body class="print-document">${settings.hasBorder ? '<div class="page-border"></div>' : ""}${
    settings.watermark ? `<div class="watermark"><span>${escapeHtml(settings.watermark)}</span></div>` : ""
  }<div class="tiptap ProseMirror">${documentHtml(editor)}</div></body></html>`;
  frame.onload = async () => {
    const view = frame.contentWindow;
    if (!view) return;
    await view.document.fonts.ready;
    view.addEventListener("afterprint", () => setTimeout(() => frame.remove(), 500));
    view.focus();
    view.print();
  };
  document.querySelector(".print-frame")?.remove();
  document.body.append(frame);
}
