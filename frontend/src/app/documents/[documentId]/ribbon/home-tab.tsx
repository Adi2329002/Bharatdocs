"use client";

import { type CSSProperties, useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { Mark } from "@tiptap/pm/model";
import {
  AArrowDownIcon, AArrowUpIcon, AlignCenterIcon, AlignJustifyIcon, AlignLeftIcon, AlignRightIcon, ArrowDownAZIcon, BaselineIcon, BoldIcon,
  CaseSensitiveIcon, ClipboardIcon, CopyIcon, HighlighterIcon, IndentDecreaseIcon, IndentIncreaseIcon, ItalicIcon, LanguagesIcon, ListChecksIcon,
  ListIcon, ListOrderedIcon, MicIcon, MousePointer2Icon, PaintbrushIcon, PaintBucketIcon, RemoveFormattingIcon, ReplaceIcon, ScissorsIcon, SearchIcon,
  SquareIcon, StrikethroughIcon, SubscriptIcon, SuperscriptIcon, TypeIcon, UnderlineIcon, UnfoldVerticalIcon, Volume2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { LanguageSelect } from "@/components/language-select";
import { TypingSelect } from "@/components/typing-select";
import { ask } from "@/lib/ask";
import { t as translateNow, useT } from "@/lib/i18n";
import { CASES, changeCase, sortSelection } from "@/lib/text-tools";
import { useEditorStore } from "@/store/use-editor-store";
import { cn } from "@/lib/utils";
import { ColorMenu, Group, HIGHLIGHTS, Menu, MenuItem, MenuLine, MenuTitle, Row, Rows, TEXT_COLORS, TINTS, Tool } from "./controls";
import type { DocumentActions } from "./use-document-actions";

const FONTS: Record<string, [value: string, label?: string][]> = {
  "Indian scripts": [["Noto Sans Devanagari", "Noto Sans Hindi"], ["Noto Sans Bengali"], ["Noto Sans Tamil"], ["Noto Sans Telugu"], ["Noto Sans Gujarati"], ["Noto Sans Gurmukhi"], ["Noto Sans Kannada"], ["Noto Sans Malayalam"], ["Noto Sans Oriya"], ["Noto Sans Sinhala"], ["Noto Nastaliq Urdu"], ["Noto Sans Arabic"]],
  "On most computers": [["Arial"], ["Times New Roman"], ["Courier New"], ["Georgia"], ["Verdana"], ["Tahoma"], ["Trebuchet MS"], ["Impact"]],
  Modern: [["Inter"], ["Roboto"], ["Montserrat"], ["Poppins"], ["Open Sans"], ["Lato"], ["Oswald"], ["Raleway"], ["Ubuntu"]],
  Classic: [["Playfair Display"], ["Merriweather"], ["Lora"], ["Libre Baskerville"], ["PT Serif"], ["Crimson Text"]],
  Handwriting: [["Dancing Script"], ["Pacifico"], ["Indie Flower"], ["Lobster"], ["Caveat"], ["Satisfy"]],
  "Fixed width": [["Source Code Pro"], ["Roboto Mono"], ["Space Mono"], ["Inconsolata"]],
};
const KNOWN_FONTS = Object.values(FONTS).flat().map(([value]) => value);
const SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

/** The font and size (in points) at the cursor, including what comes from the paragraph's style. */
function currentFont(editor: Editor) {
  const own = editor.getAttributes("textStyle");
  let family: string = own.fontFamily ?? "";
  let size: string = own.fontSize ?? "";
  if (!family || !size) {
    try {
      const { node, offset } = editor.view.domAtPos(editor.state.selection.from);
      const child = node.childNodes[offset];
      const element = node instanceof HTMLElement ? (child instanceof HTMLElement ? child : node) : node.parentElement;
      if (element) {
        const style = getComputedStyle(element);
        family ||= style.fontFamily;
        size ||= style.fontSize;
      }
    } catch {
      // The editor is not on the page yet.
    }
  }
  const points = parseFloat(size) * (size.endsWith("pt") ? 1 : 0.75);
  return { family: family.split(",")[0].replace(/["']/g, "").trim(), size: Math.round(points * 2) / 2 || 12 };
}

export const paragraphAttributes = (editor: Editor) => editor.getAttributes(editor.isActive("heading") ? "heading" : "paragraph");

/** Changes every selected paragraph and heading. */
export const setParagraphs = (editor: Editor, attributes: Record<string, unknown>) =>
  editor.chain().updateAttributes("paragraph", attributes).updateAttributes("heading", attributes).run();

export function changeIndent(editor: Editor, step: 1 | -1) {
  for (const item of ["listItem", "taskItem"]) {
    if (!editor.isActive(item)) continue;
    if (step > 0) editor.chain().focus().sinkListItem(item).run();
    else editor.chain().focus().liftListItem(item).run();
    return;
  }
  const indent = Math.max(0, (Number(paragraphAttributes(editor).indent) || 0) + step * 1.27);
  setParagraphs(editor, { indent: Number(indent.toFixed(2)) || null });
  editor.commands.focus();
}

interface Style {
  label: string;
  look: CSSProperties;
  apply: (editor: Editor) => void;
  isActive: (editor: Editor) => boolean;
}
const paragraphStyle = (label: string, styleName: string | null, look: CSSProperties): Style => ({
  label,
  look,
  apply: (editor) => editor.chain().focus().clearNodes().setParagraph().updateAttributes("paragraph", { styleName }).run(),
  isActive: (editor) => editor.isActive("paragraph", { styleName }) && !editor.isActive("blockquote"),
});
const headingStyle = (level: 1 | 2 | 3 | 4, look: CSSProperties): Style => ({
  label: `Heading ${level}`,
  look: { fontWeight: 600, ...look },
  apply: (editor) => editor.chain().focus().setHeading({ level }).updateAttributes("heading", { styleName: null }).run(),
  isActive: (editor) => editor.isActive("heading", { level }),
});
const STYLES: Style[] = [
  paragraphStyle("Normal", null, {}),
  paragraphStyle("Title", "title", { fontSize: 19, fontWeight: 600 }),
  headingStyle(1, { fontSize: 17 }),
  headingStyle(2, { fontSize: 15 }),
  { label: "Quote", look: { fontStyle: "italic" }, apply: (editor) => editor.chain().focus().toggleBlockquote().run(), isActive: (editor) => editor.isActive("blockquote") },
  paragraphStyle("Subtitle", "subtitle", { fontSize: 15, opacity: 0.75 }),
  headingStyle(3, { fontSize: 14 }),
  headingStyle(4, { fontSize: 13 }),
  { label: "Code", look: { fontFamily: "monospace" }, apply: (editor) => editor.chain().focus().toggleCodeBlock().run(), isActive: (editor) => editor.isActive("codeBlock") },
];

const BULLETS = { "● Round": "disc", "○ Hollow": "circle", "■ Square": "square" };
const NUMBERS = {
  "1. 2. 3.": "decimal", "a. b. c.": "lower-alpha", "A. B. C.": "upper-alpha", "i. ii. iii.": "lower-roman", "I. II. III.": "upper-roman",
  "१. २. ३. (Devanagari)": "devanagari", "১. ২. ৩. (Bengali)": "bengali", "௧. ௨. ௩. (Tamil)": "tamil", "౧. ౨. ౩. (Telugu)": "telugu",
};

function setList(editor: Editor, type: "bulletList" | "orderedList", listStyle: string) {
  const chain = editor.chain().focus();
  if (!editor.isActive(type)) chain.toggleList(type, "listItem", true);
  chain.updateAttributes(type, { listStyle }).run();
}

/** Word's Format Painter: copies how the text looks, then gives that look to the next text selected. */
function useFormatPainter(editor: Editor) {
  const [copied, setCopied] = useState<{ marks: readonly Mark[]; block: string; attributes: Record<string, unknown> } | null>(null);

  useEffect(() => {
    if (!copied) return;
    const dom = editor.view.dom;
    const paint = () =>
      setTimeout(() => {
        const { from, to, empty, $from, $to } = editor.state.selection;
        if (empty) return;
        const chain = editor.chain().focus().command(({ tr, state }) => {
          for (const type of Object.values(state.schema.marks)) if (type.name !== "link") tr.removeMark(from, to, type);
          for (const mark of copied.marks) if (mark.type.name !== "link") tr.addMark(from, to, mark);
          return true;
        });
        // Like Word, the paragraph's own format is copied only onto whole paragraphs.
        if ($from.parentOffset === 0 && $to.parentOffset === $to.parent.content.size && ["paragraph", "heading"].includes(copied.block)) {
          chain.setNode(copied.block, copied.attributes);
        }
        chain.run();
        setCopied(null);
      });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCopied(null);
    dom.classList.add("is-painting");
    dom.addEventListener("mouseup", paint);
    window.addEventListener("keydown", onKey);
    return () => {
      dom.classList.remove("is-painting");
      dom.removeEventListener("mouseup", paint);
      window.removeEventListener("keydown", onKey);
    };
  }, [copied, editor]);

  const toggle = () => {
    if (copied) return setCopied(null);
    const { $from, from, to, empty } = editor.state.selection;
    let marks: readonly Mark[] | null = empty ? $from.marks() : null;
    editor.state.doc.nodesBetween(from, to, (node) => {
      if (node.isText) marks ??= node.marks;
    });
    setCopied({ marks: marks ?? [], block: $from.parent.type.name, attributes: $from.parent.attrs });
  };
  return { isPainting: !!copied, toggle };
}

const selectClass = "h-7 max-sm:h-10 rounded border border-input bg-background px-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function HomeTab({ editor, actions }: { editor: Editor; actions: DocumentActions }) {
  const t = useT();
  const setFindPanel = useEditorStore((state) => state.setFindPanel);
  const painter = useFormatPainter(editor);
  const font = currentFont(editor);
  const paragraph = paragraphAttributes(editor);
  const run = () => editor.chain().focus();
  const setSize = (size: number) => run().setFontSize(`${size}pt`).run();
  const isInList = editor.isActive("listItem") || editor.isActive("taskItem");

  const setCustomSize = async () => {
    const answers = await ask({
      title: t("Font size"),
      action: t("Apply"),
      fields: [{ name: "size", label: t("Size in points"), defaultValue: String(font.size) }],
      validate: ({ size }) => (Number(size) >= 1 && Number(size) <= 400 ? undefined : translateNow("Enter a number from 1 to 400.")),
    });
    if (answers) setSize(Number(answers.size));
  };
  const sort = (direction: 1 | -1) => {
    if (!sortSelection(editor, direction)) toast.info(t("Select the lines you want to sort first."));
  };

  return (
    <>
      <Group label="Clipboard" className="max-sm:order-last">
        <Menu icon={ClipboardIcon} label="Paste" look="large">
          <MenuItem icon={ClipboardIcon} label="Paste" keys="Ctrl+V" onSelect={() => actions.paste(false)} />
          <MenuItem icon={TypeIcon} label="Paste text only" keys="Ctrl+Shift+V" onSelect={() => actions.paste(true)} />
        </Menu>
        <Rows>
          <Row>
            <Tool icon={ScissorsIcon} label="Cut" keys="Ctrl+X" disabled={editor.state.selection.empty} onClick={() => actions.copyOrCut("cut")} />
            <Tool icon={CopyIcon} label="Copy" keys="Ctrl+C" disabled={editor.state.selection.empty} onClick={() => actions.copyOrCut("copy")} />
          </Row>
          <Tool icon={PaintbrushIcon} label="Format painter" active={painter.isPainting} onClick={painter.toggle} />
        </Rows>
      </Group>

      <Group label="Font">
        <Rows>
          <Row>
            <select aria-label={t("Font")} value={font.family} onChange={(e) => run().setFontFamily(e.target.value).run()} className={cn(selectClass, "w-32")}>
              {!KNOWN_FONTS.includes(font.family) && <option value={font.family}>{font.family}</option>}
              {Object.entries(FONTS).map(([group, fonts]) => (
                <optgroup key={group} label={t(group)}>
                  {fonts.map(([value, label]) => <option key={value} value={value} style={{ fontFamily: value }}>{label ?? value}</option>)}
                </optgroup>
              ))}
            </select>
            <select aria-label={t("Font size")} value={font.size} onChange={(e) => (e.target.value === "other" ? setCustomSize() : setSize(Number(e.target.value)))} className={cn(selectClass, "w-14 max-sm:w-[4.25rem]")}>
              {[...new Set([...SIZES, font.size])].sort((a, b) => a - b).map((size) => <option key={size} value={size}>{size}</option>)}
              <option value="other">{t("Other...")}</option>
            </select>
            <Tool icon={AArrowUpIcon} label="Increase font size" keys="Ctrl+Shift+>" onClick={() => stepFontSize(editor, 1)} />
            <Tool icon={AArrowDownIcon} label="Decrease font size" keys="Ctrl+Shift+<" onClick={() => stepFontSize(editor, -1)} />
            <Menu icon={CaseSensitiveIcon} label="Change case" disabled={editor.state.selection.empty}>
              {Object.entries(CASES).map(([label, change]) => <MenuItem key={label} label={label} onSelect={() => changeCase(editor, change)} />)}
            </Menu>
            <Tool icon={RemoveFormattingIcon} label="Clear formatting" onClick={() => {
              run().unsetAllMarks().clearNodes().run();
              setParagraphs(editor, { styleName: null, indent: null, indentRight: null, lineHeight: null, spaceBefore: null, spaceAfter: null, shading: null, border: null, textAlign: null });
            }} />
          </Row>
          {/* Used most, so on phones it comes before the font. */}
          <Row className="max-sm:order-first">
            <Tool icon={BoldIcon} label="Bold" keys="Ctrl+B" active={editor.isActive("bold")} onClick={() => run().toggleBold().run()} />
            <Tool icon={ItalicIcon} label="Italic" keys="Ctrl+I" active={editor.isActive("italic")} onClick={() => run().toggleItalic().run()} />
            <Tool icon={UnderlineIcon} label="Underline" keys="Ctrl+U" active={editor.isActive("underline")} onClick={() => run().toggleUnderline().run()} />
            <Tool icon={StrikethroughIcon} label="Strikethrough" keys="Ctrl+Shift+S" active={editor.isActive("strike")} onClick={() => run().toggleStrike().run()} />
            <Tool icon={SubscriptIcon} label="Subscript" keys="Ctrl+," active={editor.isActive("subscript")} onClick={() => run().unsetSuperscript().toggleSubscript().run()} />
            <Tool icon={SuperscriptIcon} label="Superscript" keys="Ctrl+." active={editor.isActive("superscript")} onClick={() => run().unsetSubscript().toggleSuperscript().run()} />
            <ColorMenu icon={HighlighterIcon} label="Highlight colour" colors={HIGHLIGHTS} none="No highlight" swatch={editor.getAttributes("highlight").color ?? "transparent"}
              onSelect={(color) => (color ? run().setHighlight({ color }).run() : run().unsetHighlight().run())} />
            <ColorMenu icon={BaselineIcon} label="Font colour" colors={TEXT_COLORS} none="Automatic" custom swatch={editor.getAttributes("textStyle").color ?? null}
              onSelect={(color) => (color ? run().setColor(color).run() : run().unsetColor().run())} />
          </Row>
        </Rows>
      </Group>

      <Group label="Paragraph">
        <Rows>
          <Row>
            <Menu icon={ListIcon} label="Bullets" active={editor.isActive("bulletList")}>
              {Object.entries(BULLETS).map(([label, style]) => <MenuItem key={style} label={label} active={editor.isActive("bulletList", { listStyle: style })} onSelect={() => setList(editor, "bulletList", style)} />)}
              <MenuItem label="No bullets" disabled={!editor.isActive("bulletList")} onSelect={() => run().toggleBulletList().run()} />
            </Menu>
            <Menu icon={ListOrderedIcon} label="Numbering" active={editor.isActive("orderedList")}>
              {Object.entries(NUMBERS).map(([label, style]) => <MenuItem key={style} label={label} active={editor.isActive("orderedList", { listStyle: style })} onSelect={() => setList(editor, "orderedList", style)} />)}
              <MenuItem label="No numbers" disabled={!editor.isActive("orderedList")} onSelect={() => run().toggleOrderedList().run()} />
            </Menu>
            <Tool icon={ListChecksIcon} label="Checklist" active={editor.isActive("taskList")} onClick={() => run().toggleTaskList().run()} />
            <Tool icon={IndentDecreaseIcon} label="Decrease indent" disabled={!isInList && !paragraph.indent} onClick={() => changeIndent(editor, -1)} />
            <Tool icon={IndentIncreaseIcon} label="Increase indent" onClick={() => changeIndent(editor, 1)} />
            <Menu icon={ArrowDownAZIcon} label="Sort">
              <MenuItem label="A to Z, 1 to 9" onSelect={() => sort(1)} />
              <MenuItem label="Z to A, 9 to 1" onSelect={() => sort(-1)} />
            </Menu>
          </Row>
          <Row>
            {([["left", AlignLeftIcon, "L"], ["center", AlignCenterIcon, "E"], ["right", AlignRightIcon, "R"], ["justify", AlignJustifyIcon, "J"]] as const).map(([side, icon, key]) => (
              <Tool key={side} icon={icon} label={side === "justify" ? "Justify" : `Align ${side}`} keys={`Ctrl+Shift+${key}`} active={editor.isActive({ textAlign: side })} onClick={() => run().setTextAlign(side).run()} />
            ))}
            <SpacingMenu editor={editor} />
            <ColorMenu icon={PaintBucketIcon} label="Shading" colors={TINTS} none="No shading" swatch={paragraph.shading ?? "transparent"}
              onSelect={(shading) => { setParagraphs(editor, { shading }); editor.commands.focus(); }} />
            <Menu icon={SquareIcon} label="Borders" active={!!paragraph.border}>
              {([["No border", null], ["Bottom border", "bottom"], ["Top border", "top"], ["Box", "box"]] as const).map(([label, border]) => (
                <MenuItem key={label} label={label} active={(paragraph.border ?? null) === border} onSelect={() => { setParagraphs(editor, { border }); editor.commands.focus(); }} />
              ))}
            </Menu>
          </Row>
        </Rows>
      </Group>

      <Group label="Styles">
        {STYLES.slice(0, 5).map((style, i) => (
          <button
            key={style.label}
            type="button"
            aria-pressed={style.isActive(editor)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => style.apply(editor)}
            className={cn(
              "h-[54px] min-w-[74px] max-sm:h-9 items-center justify-center overflow-hidden rounded border px-1.5 text-center text-[13px] leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              i < 3 ? "flex" : "hidden min-[1400px]:flex",
              style.isActive(editor) ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary",
            )}
          >
            <span className={style.label.startsWith("Heading") ? "text-primary" : undefined} style={{ ...style.look, fontSize: Math.min(17, Number(style.look.fontSize) || 13), ...(style.label.startsWith("Heading") && { fontSize: 13 }) }}>{t(style.label)}</span>
          </button>
        ))}
        <Menu icon={TypeIcon} label="All styles">
          {STYLES.map((style) => <MenuItem key={style.label} label={style.label} style={style.look} active={style.isActive(editor)} onSelect={() => style.apply(editor)} />)}
        </Menu>
      </Group>

      <Group label="Language">
        <Rows>
          <Row>
            <LanguageSelect className="w-24 max-sm:h-10 max-sm:w-32" />
            <TypingSelect className="w-28 max-sm:h-10 max-sm:w-36" />
          </Row>
          <Row>
            <Tool icon={LanguagesIcon} label="Translate" onClick={actions.translate} />
            <Tool icon={MicIcon} label={actions.isListening ? "Stop dictating" : "Dictate"} active={actions.isListening} onClick={actions.dictate} />
            <Tool icon={Volume2Icon} label={actions.isSpeaking ? "Stop reading" : "Read aloud"} active={actions.isSpeaking} onClick={actions.speak} />
          </Row>
        </Rows>
      </Group>

      <Group label="Editing">
        <Rows>
          <Tool icon={SearchIcon} label="Find" look="row" keys="Ctrl+F" onClick={() => setFindPanel("find")} />
          <Tool icon={ReplaceIcon} label="Replace" look="row" keys="Ctrl+H" onClick={() => setFindPanel("replace")} />
        </Rows>
        <Tool icon={MousePointer2Icon} label="Select all" keys="Ctrl+A" onClick={() => run().selectAll().run()} />
      </Group>
    </>
  );
}

export function stepFontSize(editor: Editor, step: 1 | -1) {
  const { size } = currentFont(editor);
  const next = step > 0 ? SIZES.find((s) => s > size) : SIZES.findLast((s) => s < size);
  if (next) editor.chain().focus().setFontSize(`${next}pt`).run();
}

export function SpacingMenu({ editor, look }: { editor: Editor; look?: "large" }) {
  const paragraph = paragraphAttributes(editor);
  const set = (attributes: Record<string, unknown>) => { setParagraphs(editor, attributes); editor.commands.focus(); };
  return (
    <Menu icon={UnfoldVerticalIcon} label="Line spacing" look={look}>
      <MenuTitle>Between lines</MenuTitle>
      {[1, 1.15, 1.5, 2, 2.5, 3].map((height) => (
        <MenuItem key={height} label={height.toFixed(height === 1.15 ? 2 : 1)} active={Number(paragraph.lineHeight) === height} onSelect={() => set({ lineHeight: height })} />
      ))}
      <MenuLine />
      <MenuItem label={paragraph.spaceBefore ? "Remove space before" : "Add space before"} onSelect={() => set({ spaceBefore: paragraph.spaceBefore ? null : 12 })} />
      <MenuItem label={paragraph.spaceAfter ? "Remove space after" : "Add space after"} onSelect={() => set({ spaceAfter: paragraph.spaceAfter ? null : 12 })} />
    </Menu>
  );
}
