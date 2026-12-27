"use client";

import type { Editor } from "@tiptap/react";
import { useQuery } from "@tanstack/react-query";
import { HistoryIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api, type DocumentDetails } from "@/lib/api";
import { formatDate, useLanguage, useT } from "@/lib/i18n";

export type DialogName = "versions" | "details" | "shortcuts" | null;

const SHORTCUTS: [string, string][] = [
  ["Bold, italic, underline", "Ctrl+B, I, U"], ["Copy, cut, paste", "Ctrl+C, X, V"], ["Undo, redo", "Ctrl+Z, Y"], ["Find", "Ctrl+F"], ["Replace", "Ctrl+H"],
  ["Link", "Ctrl+K"], ["Print or save as PDF", "Ctrl+P"], ["Page break", "Ctrl+Enter"], ["Line break", "Shift+Enter"], ["Larger or smaller text", "Ctrl+Shift+> or <"],
  ["Align left, centre, right, justify", "Ctrl+Shift+L, E, R, J"], ["Heading 1 to 4", "Ctrl+Alt+1 to 4"], ["Normal text", "Ctrl+Alt+0"],
  ["Numbered, bulleted list, checklist", "Ctrl+Shift+7, 8, 9"], ["Hide or show the ribbon", "Ctrl+F1"],
];

export function RibbonDialogs({ dialog, onClose, editor, details, title, onRestore }: {
  dialog: DialogName; onClose: () => void; editor: Editor; details: DocumentDetails; title: string; onRestore: (id: string) => Promise<boolean>;
}) {
  const t = useT();
  const { language } = useLanguage();
  const { data: versions, isLoading } = useQuery({
    queryKey: ["versions", details.id],
    queryFn: () => api.documents.versions(details.id),
    enabled: dialog === "versions",
  });
  const counts = editor.storage.characterCount;
  const rows: [string, string | number][] =
    dialog === "shortcuts"
      ? SHORTCUTS
      : dialog === "details"
        ? [
            ["Title", title], ["Words", counts.words()], ["Characters", counts.characters()], ["Paragraphs", paragraphs(editor)],
            ["Created", formatDate(details.createdAt, language)], ["Owner", `${details.ownerName} (${details.ownerEmail})`],
          ]
        : [];

  return (
    <>
      <Sheet open={dialog === "versions"} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="flex w-full flex-col sm:max-w-md">
          <SheetHeader className="border-b border-border pb-4">
            <SheetTitle className="flex items-center gap-2"><HistoryIcon className="size-5 text-primary" /> {t("Version history")}</SheetTitle>
            <SheetDescription>{t("Choose a saved version to bring it back.")}</SheetDescription>
          </SheetHeader>
          <ul className="flex flex-1 flex-col gap-2 overflow-y-auto">
            {versions?.map((version) => (
              <li key={version.id}>
                <button
                  type="button"
                  onClick={async () => { if (await onRestore(version.id)) onClose(); }}
                  className="version w-full rounded-lg border border-border p-3 text-start transition-colors hover:border-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="block text-sm font-semibold">{version.title}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(version.createdAt, language)}{version.authorName && ` · ${version.authorName}`}</span>
                </button>
              </li>
            ))}
            {!versions?.length && <li className="mt-8 text-center text-sm text-muted-foreground">{t(isLoading ? "Loading..." : "No saved versions yet. Use Save version on the Review tab.")}</li>}
          </ul>
        </SheetContent>
      </Sheet>

      <Dialog open={rows.length > 0} onOpenChange={(open) => !open && onClose()}>
        <DialogContent aria-describedby={undefined} className="max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg bg-card">
          <DialogTitle>{t(dialog === "shortcuts" ? "Keyboard shortcuts" : "Document details")}</DialogTitle>
          <dl className="divide-y divide-border text-sm">
            {rows.map(([name, value]) => (
              <div key={name} className="flex justify-between gap-6 py-2">
                <dt className="text-muted-foreground">{t(name)}</dt>
                <dd className="text-end font-medium [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}

function paragraphs(editor: Editor) {
  let count = 0;
  editor.state.doc.descendants((node) => {
    if (node.isTextblock && node.textContent.trim()) count++;
    return !node.isTextblock;
  });
  return count;
}
