"use client";

import "./fonts";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { EyeOff } from "lucide-react";
import { ScriptMargins } from "@/components/script-margins";
import { AiSidebar } from "@/components/ui/AiSidebar";
import { Button } from "@/components/ui/button";
import { spellingLanguages } from "@/extensions/spelling";
import { api, ApiError, errorText, type DocumentDetails, type User } from "@/lib/api";
import { useLanguage, useT } from "@/lib/i18n";
import { pageDimensions, usePageSettings } from "@/lib/page-settings";
import { useRequiredUser } from "@/lib/use-user";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/use-editor-store";
import { htmlLanguage } from "@/store/use-language-store";
import { useTypingStore } from "@/store/use-typing-store";
import { Editor } from "./editor";
import { FindPanel } from "./find-panel";
import { FootnoteList } from "./footnotes";
import { GrammarPanel, SpellingHelper } from "./proofing";
import { Ribbon } from "./ribbon/ribbon";
import { Room } from "./room";
import { NavigationPane, StatusBar } from "./side-and-status";

export default function DocumentIdPage({ params }: { params: Promise<{ documentId: string }> }) {
  const t = useT();
  const { documentId } = use(params);
  const { user, error: userError } = useRequiredUser();
  const { data: details, error } = useQuery({
    queryKey: ["document", documentId],
    queryFn: () => api.documents.get(documentId),
    enabled: !!user,
  });

  const problem = error ?? userError;
  if (problem && !details) {
    const isMissing = problem instanceof ApiError && problem.status === 404;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <p>{t(isMissing ? "This document does not exist, or it has not been shared with you." : errorText(problem))}</p>
        <Link href="/" className="text-primary hover:underline">{t("Go to my documents")}</Link>
      </div>
    );
  }
  if (!user || !details) return <div className="flex min-h-screen items-center justify-center">{t("Loading...")}</div>;

  return (
    <Room key={documentId} documentId={documentId}>
      <Workspace details={details} user={user} />
    </Room>
  );
}

function Workspace({ details, user }: { details: DocumentDetails; user: User }) {
  const { editor, isPresentationMode, togglePresentationMode, zoom, isAiSidebarOpen, isGrammarOpen, isNavigationOpen, isSpellingOn, findPanel } = useEditorStore();
  const t = useT();
  const { language } = useLanguage();
  const [page, setPage] = usePageSettings();
  // The browser's own checker is used only when this server has no dictionaries, or words would be underlined twice.
  const [hasDictionaries, setHasDictionaries] = useState(true);
  useEffect(() => void api.ai.translatable().then((translatable) => useTypingStore.setState({ translatable }), () => {}), []);
  useEffect(() => void spellingLanguages().then((languages) => setHasDictionaries(languages.length > 0)), []);
  const { width, height, vertical, horizontal } = pageDimensions(page);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background">
      {!isPresentationMode && (
        <div className="z-40 shrink-0">
          <Ribbon details={details} user={user} page={page} setPage={setPage} />
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        {!isPresentationMode && isNavigationOpen && editor && <NavigationPane editor={editor} />}

        <div id="page-area" className="relative isolate min-w-0 flex-1 bg-secondary/60">
          {!isPresentationMode && <ScriptMargins contentWidth={((width * 96) / 25.4) * (zoom / 100)} className="absolute inset-0 -z-10" />}
          {findPanel && editor && <FindPanel editor={editor} />}
          <div className="flex h-full overflow-auto px-2 py-3 sm:px-6 sm:py-8">
            <div
              lang={htmlLanguage(language)}
              // The document reads the same for everyone. Each paragraph finds its own direction (globals.css).
              dir="ltr"
              spellCheck={isSpellingOn && !hasDictionaries}
              className={cn("page relative isolate m-auto mt-0 h-fit w-full shrink-0 border border-border bg-card text-foreground shadow-sm", page.color && "page-tinted")}
              style={{
                zoom: zoom / 100,
                maxWidth: `${width}mm`,
                minHeight: `${height}mm`,
                backgroundColor: page.color ?? undefined,
                ...(page.color && { "--paper": page.color }),
                "--page-break-name": JSON.stringify(t("Page break")),
                "--page-vertical": `${vertical}mm`,
                "--page-horizontal": `${horizontal}mm`,
                "--page-columns": page.columns > 1 ? page.columns : "auto",
              } as React.CSSProperties}
            >
              {page.hasBorder && <div aria-hidden className="page-border" />}
              {page.watermark && <div aria-hidden className="watermark"><span>{page.watermark}</span></div>}
              <Editor user={user} initialContent={details.role === "owner" ? details.initialContent : null} />
              {editor && <FootnoteList editor={editor} />}
              {editor && <SpellingHelper editor={editor} />}
            </div>
          </div>
        </div>

        {!isPresentationMode && isAiSidebarOpen && <AiSidebar />}
        {!isPresentationMode && isGrammarOpen && editor && <GrammarPanel editor={editor} />}
      </div>

      {!isPresentationMode && editor && <StatusBar editor={editor} />}

      {isPresentationMode && (
        <Button onClick={togglePresentationMode} variant="outline" className="fixed bottom-8 end-8 z-50 gap-2 rounded-full px-6 shadow-lg hover:bg-muted">
          <EyeOff className="size-4" /> {t("Leave focus")}
        </Button>
      )}
    </div>
  );
}
