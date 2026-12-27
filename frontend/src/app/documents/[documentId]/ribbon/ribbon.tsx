"use client";

import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { type Editor, useEditorState } from "@tiptap/react";
import {
  ChevronDownIcon, ChevronUpIcon, CopyPlusIcon, FileIcon, FilePlusIcon, FileTextIcon, FolderOpenIcon, GlobeIcon, HistoryIcon, InfoIcon, LinkIcon, MailIcon,
  PenLineIcon, PrinterIcon, Redo2Icon, SaveIcon, SparklesIcon, Trash2Icon, Undo2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { Brand, PrintBorder } from "@/components/brand";
import { UserMenu } from "@/components/user-menu";
import { Button } from "@/components/ui/button";
import { DocumentShare } from "@/components/ui/document-share";
import { Input } from "@/components/ui/input";
import ThemeToggle from "@/components/ui/theme-toggle";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { DocumentDetails, User } from "@/lib/api";
import { t as translateNow, useT } from "@/lib/i18n";
import type { PageSettings } from "@/lib/page-settings";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/use-editor-store";
import { Menu, MenuItem, MenuLine, Tool } from "./controls";
import { type DialogName, RibbonDialogs } from "./dialogs";
import { HomeTab, stepFontSize } from "./home-tab";
import { HelpTab, InsertTab, LayoutTab, PictureTab, ReferencesTab, ReviewTab, type TabProps, TableTab, ViewTab } from "./other-tabs";
import { type DocumentActions, useDocumentActions } from "./use-document-actions";

const TABS = { Home: HomeTab, Insert: InsertTab, Layout: LayoutTab, References: ReferencesTab, Review: ReviewTab, View: ViewTab, Help: HelpTab, Table: TableTab, Picture: PictureTab };
type TabName = keyof typeof TABS;

interface RibbonProps {
  details: DocumentDetails;
  user: User;
  page: PageSettings;
  setPage: (changes: Partial<PageSettings>) => void;
}

export function Ribbon(props: RibbonProps) {
  const editor = useEditorStore((state) => state.editor);
  return editor && <LoadedRibbon {...props} editor={editor} />;
}

function LoadedRibbon({ details, user, page, setPage, editor }: RibbonProps & { editor: Editor }) {
  // Draw again whenever the text or the cursor changes, so the buttons show the format at the cursor.
  useEditorState({ editor, selector: ({ transactionNumber }) => transactionNumber });
  const { isAiSidebarOpen, toggleAiSidebar } = useEditorStore();
  const t = useT();
  const actions = useDocumentActions(details, editor, page);
  const [chosenTab, setChosenTab] = useState<TabName>("Home");
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [dialog, setDialog] = useState<DialogName>(null);
  const tabList = useRef<HTMLDivElement>(null);

  // Like Word, tables and pictures bring their own tab while they are selected.
  const tabs = (Object.keys(TABS) as TabName[]).filter(
    (name) => (name !== "Table" || editor.isActive("table")) && (name !== "Picture" || editor.isActive("image")),
  );
  const tab = tabs.includes(chosenTab) ? chosenTab : "Home";
  const Tab: React.ComponentType<TabProps> = TABS[tab];

  useShortcuts(editor, actions, () => setIsCollapsed((collapsed) => !collapsed));

  const chooseTab = (name: TabName) => {
    setChosenTab(name);
    setIsCollapsed(false);
  };
  const onTabKey = (e: ReactKeyboardEvent) => {
    const forward = document.documentElement.dir === "rtl" ? -1 : 1;
    const step = { ArrowRight: forward, ArrowLeft: -forward }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    chooseTab(next);
    tabList.current?.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className="w-full bg-card">
        <PrintBorder />
        <div className="flex items-center gap-2 px-3 pt-1.5 sm:gap-3 sm:px-4">
          <Link href="/" title={t("My documents")} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Brand compact />
          </Link>
          <div className="flex items-center max-sm:order-1">
            <Tool icon={Undo2Icon} label="Undo" keys="Ctrl+Z" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} />
            <Tool icon={Redo2Icon} label="Redo" keys="Ctrl+Y" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} />
            <span className="max-sm:hidden"><Tool icon={PrinterIcon} label="Print" keys="Ctrl+P" onClick={actions.print} /></span>
          </div>
          <Input
            id="document-title-input"
            value={actions.title}
            maxLength={300}
            onChange={(e) => actions.setTitle(e.target.value)}
            aria-label={t("Document title")}
            className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-1.5 py-0 text-base font-semibold shadow-none hover:border-border focus:border-primary focus-visible:ring-0 sm:max-w-[360px] md:text-base"
          />
          <div className="ms-auto flex shrink-0 items-center gap-1 max-sm:order-2 sm:gap-2">
            {details.role === "owner" && <DocumentShare documentId={details.id} />}
            {/* On phones it is in the document overview, which leaves room for the title. */}
            <span className="max-sm:hidden"><ThemeToggle /></span>
            <UserMenu user={user} />
          </div>
        </div>

        <div className="flex items-center gap-1 px-2 pt-1 sm:px-3">
          <FileMenu actions={actions} isOwner={details.role === "owner"} openDialog={setDialog} />
          <div ref={tabList} role="tablist" aria-label={t("Ribbon")} onKeyDown={onTabKey} className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
            {tabs.map((name) => {
              const isChosen = name === tab;
              return (
                <button
                  key={name}
                  id={`tab-${name}`}
                  type="button"
                  role="tab"
                  aria-selected={isChosen}
                  aria-controls="ribbon-panel"
                  tabIndex={isChosen ? 0 : -1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => chooseTab(name)}
                  onDoubleClick={() => setIsCollapsed(true)}
                  className={cn(
                    "shrink-0 whitespace-nowrap border-b-[3px] px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:py-2.5",
                    isChosen && !isCollapsed ? "border-primary font-semibold text-primary" : "border-transparent hover:bg-muted",
                    (name === "Table" || name === "Picture") && "text-[hsl(var(--print-madder))] dark:text-[hsl(var(--print-marigold))]",
                  )}
                >
                  {t(name)}
                </button>
              );
            })}
          </div>
          <Button size="sm" variant={isAiSidebarOpen ? "secondary" : "default"} onClick={toggleAiSidebar} aria-label={t(isAiSidebarOpen ? "Close AI" : "Ask AI")} className="h-7 gap-1.5 px-2.5 max-sm:h-10 max-sm:w-10">
            <SparklesIcon className="size-3.5" />
            <span className="max-sm:hidden">{t(isAiSidebarOpen ? "Close AI" : "Ask AI")}</span>
          </Button>
          <Tool icon={isCollapsed ? ChevronDownIcon : ChevronUpIcon} label={isCollapsed ? "Show the ribbon" : "Hide the ribbon"} keys="Ctrl+F1" onClick={() => setIsCollapsed(!isCollapsed)} />
        </div>

        <div className="border-b border-border" />
        {!isCollapsed && (
          <div key={tab} id="ribbon-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex overflow-x-auto border-b border-border bg-background/60 py-1 [scrollbar-width:thin]">
            <Tab editor={editor} actions={actions} page={page} setPage={setPage} openDialog={setDialog} />
          </div>
        )}
      </div>
      <RibbonDialogs dialog={dialog} onClose={() => setDialog(null)} editor={editor} details={details} title={actions.title} onRestore={actions.restoreVersion} />
    </TooltipProvider>
  );
}

function FileMenu({ actions, isOwner, openDialog }: { actions: DocumentActions; isOwner: boolean; openDialog: (dialog: DialogName) => void }) {
  return (
    <Menu icon={FileIcon} label="File" look="row" width="w-64">
      <MenuItem icon={FilePlusIcon} label="New" onSelect={actions.newDocument} />
      <MenuItem icon={FolderOpenIcon} label="Open a file" onSelect={actions.openFile} />
      <MenuItem icon={CopyPlusIcon} label="Make a copy" onSelect={actions.copyDocument} />
      <MenuItem icon={PenLineIcon} label="Rename" onSelect={() => document.getElementById("document-title-input")?.focus()} />
      <MenuLine />
      <MenuItem icon={PrinterIcon} label="Print or save as PDF" keys="Ctrl+P" onSelect={actions.print} />
      <MenuItem icon={GlobeIcon} label="Download as web page" onSelect={actions.downloadHtml} />
      <MenuItem icon={FileTextIcon} label="Download as plain text" onSelect={actions.downloadText} />
      <MenuLine />
      <MenuItem icon={LinkIcon} label="Share link" onSelect={actions.shareLink} />
      <MenuItem icon={MailIcon} label="Email link" onSelect={actions.email} />
      <MenuLine />
      <MenuItem icon={SaveIcon} label="Save version" onSelect={actions.saveVersion} />
      <MenuItem icon={HistoryIcon} label="Version history" onSelect={() => openDialog("versions")} />
      <MenuItem icon={InfoIcon} label="Details" onSelect={() => openDialog("details")} />
      {isOwner && (
        <>
          <MenuLine />
          <MenuItem icon={Trash2Icon} label="Delete document" onSelect={actions.remove} />
        </>
      )}
    </Menu>
  );
}

function useShortcuts(editor: Editor, actions: DocumentActions, toggleRibbon: () => void) {
  const latest = useRef({ actions, toggleRibbon });
  useEffect(() => {
    latest.current = { actions, toggleRibbon };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector("[role=dialog] form, [role=alertdialog]")) return;
      const { actions, toggleRibbon } = latest.current;
      const { setFindPanel } = useEditorStore.getState();
      const commands: Record<string, () => void> = e.shiftKey
        ? { ">": () => stepFontSize(editor, 1), "<": () => stepFontSize(editor, -1) }
        : {
            p: actions.print,
            k: actions.insertLink,
            f: () => setFindPanel("find"),
            h: () => setFindPanel("replace"),
            s: () => toast.success(translateNow("Your changes are saved automatically.")),
            f1: toggleRibbon,
          };
      const command = commands[e.key.toLowerCase()];
      if (!command) return;
      e.preventDefault();
      command();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor]);
}
