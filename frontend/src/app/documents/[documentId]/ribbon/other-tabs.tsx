"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import type { Editor } from "@tiptap/react";
import {
  AlignCenterIcon, AlignLeftIcon, AlignRightIcon, ArrowDownToLineIcon, ArrowLeftToLineIcon, ArrowRightToLineIcon, ArrowUpToLineIcon, BookOpenCheckIcon, BookOpenTextIcon,
  CalendarDaysIcon, CaptionsIcon, ChartColumnIcon, Columns3Icon, DropletIcon, FileDownIcon, FileIcon, HistoryIcon, ImageIcon, InfoIcon, KeyboardIcon,
  LanguagesIcon, LetterTextIcon, LinkIcon, ListTreeIcon, MaximizeIcon, MicIcon, MinusIcon, MoonIcon, MoveHorizontalIcon, OmegaIcon, PaintBucketIcon,
  PanelLeftIcon, PanelTopIcon, RectangleVerticalIcon, SaveIcon, ScalingIcon, SeparatorHorizontalIcon, SmileIcon, SparklesIcon, SpellCheckIcon, SquareDashedIcon,
  SquareIcon, SquareSplitHorizontalIcon, SunIcon, SuperscriptIcon, TableCellsMergeIcon, TableIcon, TextSelectIcon, Trash2Icon, UnlinkIcon, Volume2Icon,
  WrapTextIcon, ZoomInIcon, ZoomOutIcon,
} from "lucide-react";
import { getHeadings, insertPageBreak } from "@/extensions/document-format";
import { LanguageSelect } from "@/components/language-select";
import { ask } from "@/lib/ask";
import { formatDate, t, useLanguage, useT } from "@/lib/i18n";
import { MARGINS, PAGE_SIZES, pageDimensions, type PageSettings } from "@/lib/page-settings";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/use-editor-store";
import { findLanguage } from "@/store/use-language-store";
import { insertFootnote } from "../footnotes";
import { ColorMenu, Group, Measure, Menu, MenuGrid, MenuItem, MenuLine, MenuTitle, Rows, TINTS, Tool, useCloseMenu } from "./controls";
import { paragraphAttributes, setParagraphs, SpacingMenu } from "./home-tab";
import type { ChartKind, DocumentActions } from "./use-document-actions";

export interface TabProps {
  editor: Editor;
  actions: DocumentActions;
  page: PageSettings;
  setPage: (changes: Partial<PageSettings>) => void;
  openDialog: (dialog: "versions" | "details" | "shortcuts") => void;
}

const symbols = (text: string) => text.split(" ").map((value) => ({ value, label: value }));
const SYMBOLS = {
  "Money and marks": symbols("₹ $ € £ ¥ © ® ™ § ¶ † ‡ • … – — ° № ✓ ✗ ★ ☆ ☎ ✉"),
  Mathematics: symbols("± × ÷ ≠ ≈ ≤ ≥ ∞ √ ∑ ∏ ∫ ∂ ∆ π Ω µ α β γ θ λ σ φ ∈ ∉ ⊂ ∪ ∩ ∴ ∠ ⊥"),
  "Arrows and fractions": symbols("← → ↑ ↓ ↔ ⇒ ⇔ ↵ ½ ⅓ ¼ ¾ ⅛ ¹ ² ³"),
  "Indian scripts": symbols("। ॥ ॐ ऽ ॰ ० १ २ ३ ४ ५ ६ ७ ८ ९ ৳ ௹ ੴ"),
};
const EMOJI = symbols("😀 😄 😂 😊 😍 🤔 😎 😢 😡 🙏 👍 👎 👏 🤝 💪 ✋ ❤️ 🎉 🎂 🪔 🌸 🌞 🌧️ 🔥 ⭐ 💡 📌 📎 📚 ✏️ 📅 ⏰ ✅ ❌ ⚠️ ❓ 🏠 🏫 🚆 ✈️");

function TableMenu({ editor }: { editor: Editor }) {
  return (
    <Menu icon={TableIcon} label="Table" look="large" width="w-auto">
      <TableGrid onSelect={(rows, cols) => editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()} />
    </Menu>
  );
}

function TableGrid({ onSelect }: { onSelect: (rows: number, columns: number) => void }) {
  const t = useT();
  const [size, setSize] = useState({ rows: 0, columns: 0 });
  return (
    <div onMouseLeave={() => setSize({ rows: 0, columns: 0 })}>
      <MenuTitle>{size.rows ? t("{columns} × {rows} table", size) : "Columns × rows"}</MenuTitle>
      <div className="grid grid-cols-10 gap-0.5 p-2 pt-0">
        {Array.from({ length: 80 }, (_, i) => {
          const cell = { rows: Math.floor(i / 10) + 1, columns: (i % 10) + 1 };
          return (
            <MenuCell
              key={i}
              label={t("{columns} columns, {rows} rows", cell)}
              isInside={cell.rows <= size.rows && cell.columns <= size.columns}
              onHover={() => setSize(cell)}
              onSelect={() => onSelect(cell.rows, cell.columns)}
            />
          );
        })}
      </div>
    </div>
  );
}

export function InsertTab({ editor, actions }: TabProps) {
  const { language } = useLanguage();
  const insertText = (text: string) => editor.chain().focus().insertContent({ type: "text", text }).run();
  const now = new Date();
  const other = findLanguage(language.code.startsWith("en") ? "hi" : "en-IN");
  const long = { day: "numeric", month: "long", year: "numeric" } as const;
  const dates = [...new Set([
    formatDate(now, language, long),
    formatDate(now, language, { weekday: "long", ...long }),
    formatDate(now, language, { day: "2-digit", month: "2-digit", year: "numeric" }),
    formatDate(now, other, long),
    formatDate(now, language, { hour: "numeric", minute: "2-digit" }),
  ])];
  const charts: Record<string, ChartKind> = { "Column chart": "bar", "Line chart": "line", "Pie chart": "pie", "Doughnut chart": "doughnut" };

  return (
    <>
      <Group label="Pages">
        <Tool icon={SquareSplitHorizontalIcon} label="Page break" look="large" keys="Ctrl+Enter" onClick={() => insertPageBreak(editor)} />
      </Group>
      <Group label="Tables"><TableMenu editor={editor} /></Group>
      <Group label="Illustrations">
        <Menu icon={ImageIcon} label="Picture" look="large">
          <MenuItem label="From this device" onSelect={() => actions.insertPictureFile()} />
          <MenuItem label="Camera" onSelect={() => actions.insertPictureFile("environment")} />
          <MenuItem label="From a web address" onSelect={actions.insertPictureAddress} />
        </Menu>
        <Menu icon={ChartColumnIcon} label="Chart" look="large">
          {Object.entries(charts).map(([label, kind]) => <MenuItem key={kind} label={label} onSelect={() => actions.insertChart(kind)} />)}
        </Menu>
      </Group>
      <Group label="Links">
        <Tool icon={LinkIcon} label="Link" look="large" keys="Ctrl+K" active={editor.isActive("link")} onClick={actions.insertLink} />
        {editor.isActive("link") && <Tool icon={UnlinkIcon} label="Remove link" look="large" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()} />}
      </Group>
      <Group label="Text">
        <Menu icon={CalendarDaysIcon} label="Date and time" look="large" width="w-64">
          {dates.map((date) => <MenuItem key={date} label={date} onSelect={() => insertText(date)} />)}
        </Menu>
        <Tool icon={MinusIcon} label="Line" look="large" onClick={() => editor.chain().focus().setHorizontalRule().run()} />
      </Group>
      <Group label="Symbols">
        <Menu icon={OmegaIcon} label="Symbol" look="large" width="w-72">
          {Object.entries(SYMBOLS).map(([title, items]) => (
            <div key={title}><MenuTitle>{title}</MenuTitle><MenuGrid items={items} onSelect={insertText} /></div>
          ))}
        </Menu>
        <Menu icon={SmileIcon} label="Emoji" look="large" width="w-72"><MenuGrid items={EMOJI} onSelect={insertText} /></Menu>
      </Group>
    </>
  );
}

const WATERMARKS = ["DRAFT", "CONFIDENTIAL"];

export function LayoutTab({ editor, page, setPage }: TabProps) {
  const t = useT();
  const paragraph = paragraphAttributes(editor);
  const measure = (name: string) => (value: number | null) => setParagraphs(editor, { [name]: value });
  const askForWatermark = async () => {
    const answers = await ask({
      title: t("Watermark"),
      action: t("Apply"),
      fields: [{ name: "text", label: t("Text behind the page"), defaultValue: page.watermark }],
      validate: ({ text }) => (text.trim().length > 40 ? t("Use at most 40 letters.") : undefined),
    });
    if (answers) setPage({ watermark: answers.text.trim() });
  };

  return (
    <>
      <Group label="Page setup">
        <Menu icon={SquareDashedIcon} label="Margins" look="large" width="w-64">
          {Object.entries(MARGINS).map(([name, [vertical, horizontal]]) => (
            <MenuItem key={name} label={name} active={page.margins === name} onSelect={() => setPage({ margins: name as PageSettings["margins"] })}>
              {t(name)}<span className="block text-xs text-muted-foreground">{t("Top {top} cm, sides {sides} cm", { top: vertical / 10, sides: horizontal / 10 })}</span>
            </MenuItem>
          ))}
        </Menu>
        <Menu icon={RectangleVerticalIcon} label="Orientation" look="large">
          <MenuItem label="Portrait" active={!page.isLandscape} onSelect={() => setPage({ isLandscape: false })} />
          <MenuItem label="Landscape" active={page.isLandscape} onSelect={() => setPage({ isLandscape: true })} />
        </Menu>
        <Menu icon={FileIcon} label="Size" look="large">
          {Object.entries(PAGE_SIZES).map(([name, [width, height]]) => (
            <MenuItem key={name} label={name} active={page.size === name} onSelect={() => setPage({ size: name as PageSettings["size"] })}>
              {name === "Letter" ? t("Letter paper") : t(name)}<span className="block text-xs text-muted-foreground">{width / 10} × {height / 10} {t("cm")}</span>
            </MenuItem>
          ))}
        </Menu>
        <Menu icon={Columns3Icon} label="Columns" look="large">
          {["One", "Two", "Three"].map((label, i) => <MenuItem key={label} label={label} active={page.columns === i + 1} onSelect={() => setPage({ columns: i + 1 })} />)}
        </Menu>
        <Menu icon={SeparatorHorizontalIcon} label="Breaks" look="large">
          <MenuItem label="Page break" keys="Ctrl+Enter" onSelect={() => insertPageBreak(editor)} />
          <MenuItem label="Line break" keys="Shift+Enter" onSelect={() => editor.chain().focus().setHardBreak().run()} />
        </Menu>
      </Group>
      <Group label="Page background">
        <Menu icon={DropletIcon} label="Watermark" look="large">
          <MenuItem label="No watermark" active={!page.watermark} onSelect={() => setPage({ watermark: "" })} />
          {[...new Set(WATERMARKS.flatMap((text) => [t(text), text]))].map((text) => <MenuItem key={text} label={text} active={page.watermark === text} onSelect={() => setPage({ watermark: text })} />)}
          <MenuLine />
          <MenuItem label="Your own text..." onSelect={askForWatermark} />
        </Menu>
        <ColorMenu icon={PaintBucketIcon} label="Page colour" look="large" colors={TINTS} none="No colour" onSelect={(color) => setPage({ color })} />
        <Tool icon={SquareIcon} label="Page border" look="large" active={page.hasBorder} onClick={() => setPage({ hasBorder: !page.hasBorder })} />
      </Group>
      <Group label="Indent">
        <Rows>
          <Measure label="Left" unit="cm" step={0.5} max={12} value={paragraph.indent} onChange={measure("indent")} />
          <Measure label="Right" unit="cm" step={0.5} max={12} value={paragraph.indentRight} onChange={measure("indentRight")} />
        </Rows>
      </Group>
      <Group label="Spacing">
        <Rows>
          <Measure label="Before" unit="pt" step={6} max={200} value={paragraph.spaceBefore} onChange={measure("spaceBefore")} />
          <Measure label="After" unit="pt" step={6} max={200} value={paragraph.spaceAfter} onChange={measure("spaceAfter")} />
        </Rows>
        <SpacingMenu editor={editor} look="large" />
      </Group>
    </>
  );
}

export function ReferencesTab({ editor }: TabProps) {
  const t = useT();
  const insertCaption = async (kind: "Figure" | "Table") => {
    let count = 0;
    editor.state.doc.descendants((node) => {
      if (node.attrs.styleName === "caption" && node.textContent.startsWith(`${t(kind)} `)) count++;
    });
    const answers = await ask({ title: t("Insert caption"), action: t("Insert"), fields: [{ name: "text", label: `${t(kind)} ${count + 1}:` }] });
    if (!answers) return;
    const { $to } = editor.state.selection;
    const caption = { type: "paragraph", attrs: { styleName: "caption" }, content: [{ type: "text", text: `${t(kind)} ${count + 1}: ${answers.text.trim()}` }] };
    editor.chain().focus().insertContentAt($to.depth ? $to.after(1) : $to.pos, caption).run();
  };
  const hasHeadings = getHeadings(editor).length > 0;
  return (
    <>
      <Group label="Table of contents">
        <Tool icon={ListTreeIcon} label="Table of contents" look="large" onClick={() => editor.chain().focus().insertContent({ type: "tableOfContents" }).run()} />
        {!hasHeadings && <p className="w-36 text-xs text-muted-foreground">{t("Uses your headings and updates itself.")}</p>}
      </Group>
      <Group label="Footnotes"><Tool icon={SuperscriptIcon} label="Insert footnote" look="large" onClick={() => insertFootnote(editor)} /></Group>
      <Group label="Captions">
        <Menu icon={CaptionsIcon} label="Insert caption" look="large">
          <MenuItem label="Figure" onSelect={() => insertCaption("Figure")} />
          <MenuItem label="Table" onSelect={() => insertCaption("Table")} />
        </Menu>
      </Group>
    </>
  );
}

export function ReviewTab({ actions, openDialog }: TabProps) {
  const { isSpellingOn, toggleSpelling, isGrammarOpen, toggleGrammar, isAiSidebarOpen, toggleAiSidebar } = useEditorStore();
  return (
    <>
      <Group label="Proofing">
        <Tool icon={SpellCheckIcon} label="Spelling" look="large" active={isSpellingOn} onClick={toggleSpelling} />
        <Tool icon={BookOpenCheckIcon} label="Check grammar" look="large" active={isGrammarOpen} onClick={toggleGrammar} />
        <Tool icon={LetterTextIcon} label="Word count" look="large" onClick={() => openDialog("details")} />
      </Group>
      <Group label="Speech">
        <Tool icon={Volume2Icon} label={actions.isSpeaking ? "Stop reading" : "Read aloud"} look="large" active={actions.isSpeaking} onClick={actions.speak} />
        <Tool icon={MicIcon} label={actions.isListening ? "Stop dictating" : "Dictate"} look="large" active={actions.isListening} onClick={actions.dictate} />
      </Group>
      <Group label="Language">
        <Tool icon={LanguagesIcon} label="Translate" look="large" onClick={actions.translate} />
        <LanguageSelect />
      </Group>
      <Group label="Writing help"><Tool icon={SparklesIcon} label="Ask AI" look="large" active={isAiSidebarOpen} onClick={toggleAiSidebar} /></Group>
      <Group label="Versions">
        <Tool icon={SaveIcon} label="Save version" look="large" onClick={actions.saveVersion} />
        <Tool icon={HistoryIcon} label="Version history" look="large" onClick={() => openDialog("versions")} />
      </Group>
    </>
  );
}

/** Fits the page to the width of the window. */
export function zoomToWidth(page: PageSettings) {
  const area = document.getElementById("page-area");
  if (area) useEditorStore.getState().setZoom(((area.clientWidth - 48) / ((pageDimensions(page).width * 96) / 25.4)) * 100);
}

export function ViewTab({ page }: TabProps) {
  const { zoom, setZoom, togglePresentationMode, isNavigationOpen, toggleNavigation } = useEditorStore();
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <>
      <Group label="Views">
        <Tool icon={BookOpenTextIcon} label="Focus" look="large" onClick={togglePresentationMode} />
        <Tool icon={MaximizeIcon} label="Full screen" look="large" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}))} />
        <Tool icon={isDark ? SunIcon : MoonIcon} label={isDark ? "Light mode" : "Dark mode"} look="large" onClick={() => setTheme(isDark ? "light" : "dark")} />
      </Group>
      <Group label="Show"><Tool icon={PanelLeftIcon} label="Navigation pane" look="large" active={isNavigationOpen} onClick={toggleNavigation} /></Group>
      <Group label="Zoom">
        <Tool icon={ZoomInIcon} label="Zoom in" look="large" onClick={() => setZoom(zoom + 10)} />
        <Tool icon={ZoomOutIcon} label="Zoom out" look="large" onClick={() => setZoom(zoom - 10)} />
        <Tool icon={FileIcon} label="100%" look="large" active={zoom === 100} onClick={() => setZoom(100)} />
        <Tool icon={MoveHorizontalIcon} label="Page width" look="large" onClick={() => zoomToWidth(page)} />
      </Group>
    </>
  );
}

export function HelpTab({ openDialog }: TabProps) {
  return (
    <Group label="Help">
      <Tool icon={KeyboardIcon} label="Keyboard shortcuts" look="large" onClick={() => openDialog("shortcuts")} />
      <Tool icon={InfoIcon} label="About BharatDocs" look="large" onClick={() => ask({ title: t("About BharatDocs"), description: t("A word processor for writing in Indian languages, alone or together."), action: t("Close"), hideCancel: true })} />
    </Group>
  );
}

export function TableTab({ editor }: TabProps) {
  const run = () => editor.chain().focus();
  return (
    <>
      <Group label="Rows and columns">
        <Menu icon={Trash2Icon} label="Delete" look="large">
          <MenuItem label="Delete row" onSelect={() => run().deleteRow().run()} />
          <MenuItem label="Delete column" onSelect={() => run().deleteColumn().run()} />
          <MenuItem label="Delete table" onSelect={() => run().deleteTable().run()} />
        </Menu>
        <Tool icon={ArrowUpToLineIcon} label="Insert above" look="large" onClick={() => run().addRowBefore().run()} />
        <Tool icon={ArrowDownToLineIcon} label="Insert below" look="large" onClick={() => run().addRowAfter().run()} />
        <Tool icon={ArrowLeftToLineIcon} label="Insert left" look="large" onClick={() => run().addColumnBefore().run()} />
        <Tool icon={ArrowRightToLineIcon} label="Insert right" look="large" onClick={() => run().addColumnAfter().run()} />
      </Group>
      <Group label="Merge">
        <Tool icon={TableCellsMergeIcon} label="Merge cells" look="large" disabled={!editor.can().mergeCells()} onClick={() => run().mergeCells().run()} />
        <Tool icon={TableIcon} label="Split cell" look="large" disabled={!editor.can().splitCell()} onClick={() => run().splitCell().run()} />
      </Group>
      <Group label="Header">
        <Tool icon={PanelTopIcon} label="Header row" look="large" onClick={() => run().toggleHeaderRow().run()} />
        <Tool icon={PanelLeftIcon} label="Header column" look="large" onClick={() => run().toggleHeaderColumn().run()} />
      </Group>
      <Group label="Cells">
        <ColorMenu icon={PaintBucketIcon} label="Cell shading" look="large" colors={TINTS} none="No shading" onSelect={(color) => run().setCellAttribute("background", color).run()} />
        <Menu icon={TextSelectIcon} label="Text position" look="large">
          {["top", "middle", "bottom"].map((side) => <MenuItem key={side} label={side[0].toUpperCase() + side.slice(1)} onSelect={() => run().setCellAttribute("verticalAlign", side).run()} />)}
        </Menu>
      </Group>
    </>
  );
}

export function PictureTab({ editor }: TabProps) {
  const picture = editor.getAttributes("image");
  const set = (attributes: Record<string, unknown>) => {
    const { from } = editor.state.selection;
    // Changing a picture drops it from the selection, which would close this tab.
    editor.chain().focus().updateAttributes("image", attributes).setNodeSelection(from).run();
  };
  const askForDescription = async () => {
    const answers = await ask({
      title: t("Describe the picture"),
      description: t("Read out to people who cannot see it."),
      action: t("Save"),
      fields: [{ name: "alt", label: t("Description"), defaultValue: picture.alt ?? "" }],
    });
    if (answers) set({ alt: answers.alt.trim() || null });
  };
  const places = { left: ["Left", AlignLeftIcon], center: ["Centre", AlignCenterIcon], right: ["Right", AlignRightIcon] } as const;
  return (
    <>
      <Group label="Size">
        <Menu icon={ScalingIcon} label="Width" look="large">
          <MenuItem label="Original" active={!picture.size} onSelect={() => set({ size: null })} />
          {[25, 33, 50, 75, 100].map((size) => <MenuItem key={size} label={t("{n}% of the page", { n: size })} active={Number(picture.size) === size} onSelect={() => set({ size })} />)}
        </Menu>
      </Group>
      <Group label="Position">
        {Object.entries(places).map(([align, [label, icon]]) => <Tool key={align} icon={icon} label={label} look="large" active={(picture.align ?? "left") === align} onClick={() => set({ align })} />)}
        <Menu icon={WrapTextIcon} label="Wrap text" look="large" active={/^wrap/.test(picture.align ?? "")}>
          <MenuItem label="Picture on the left" active={picture.align === "wrap-left"} onSelect={() => set({ align: "wrap-left", size: picture.size ?? 33 })} />
          <MenuItem label="Picture on the right" active={picture.align === "wrap-right"} onSelect={() => set({ align: "wrap-right", size: picture.size ?? 33 })} />
        </Menu>
      </Group>
      <Group label="Picture">
        <Tool icon={CaptionsIcon} label="Description" look="large" active={!!picture.alt} onClick={askForDescription} />
        <Tool icon={FileDownIcon} label="Save picture" look="large" onClick={() => {
          const link = document.createElement("a");
          link.href = picture.src;
          link.download = "picture";
          link.target = "_blank";
          link.click();
        }} />
        <Tool icon={Trash2Icon} label="Delete" look="large" onClick={() => editor.chain().focus().deleteSelection().run()} />
      </Group>
    </>
  );
}

function MenuCell({ label, isInside, onHover, onSelect }: { label: string; isInside: boolean; onHover: () => void; onSelect: () => void }) {
  const close = useCloseMenu();
  return (
    <button
      type="button"
      aria-label={label}
      onMouseEnter={onHover}
      onFocus={onHover}
      onClick={() => { close(); onSelect(); }}
      className={cn("size-[18px] rounded-[2px] border focus-visible:outline-none", isInside ? "border-primary bg-primary/25" : "border-border")}
    />
  );
}
