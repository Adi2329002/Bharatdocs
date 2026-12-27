"use client";

import "./fonts";
import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { useRequiredUser } from "@/lib/use-user";
import { Editor } from "./editor";
import { Room } from "./room";
import { Toolbar } from "./toolbar"; 
import { useEditorStore } from "@/store/use-editor-store"; 
import { Button } from "@/components/ui/button"; 
import { EyeOff } from "lucide-react"; 
import { cn } from "@/lib/utils";
import { AiSidebar } from "@/components/ui/AiSidebar"; 

interface DocumentIdPageProps {
  params: Promise<{ documentId: string }>;
}

export default function DocumentIdPage({ params }: DocumentIdPageProps) {
  const { documentId } = use(params);
  const { user, error: userError } = useRequiredUser();
  const { 
    isPresentationMode, 
    togglePresentationMode, 
    zoom,
    isLandscape,
    isAiSidebarOpen 
  } = useEditorStore();
  
  const { data: document, error } = useQuery({
    queryKey: ["document", documentId],
    queryFn: () => api.documents.get(documentId),
    enabled: !!user,
  });

  const problem = error ?? userError;
  if (problem && !document) {
    const isMissing = problem instanceof ApiError && problem.status === 404;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <p>{isMissing ? "This document does not exist, or it has not been shared with you." : problem.message}</p>
        <Link href="/" className="text-blue-600 hover:underline dark:text-blue-400">Go to my documents</Link>
      </div>
    );
  }
  if (!user || !document) return <div className="min-h-screen flex items-center justify-center text-foreground">Loading...</div>;

  return (
    <Room key={documentId} documentId={documentId}>
      {/* Root Flex Container */}
      <div className="flex flex-col h-screen w-full overflow-hidden bg-background">
        
        {/* Top Area (Menu + Toolbar) -> Flex Shrink prevents it from collapsing */}
        {!isPresentationMode && (
          <div className="flex-shrink-0 z-50 shadow-sm print:hidden">
            <Toolbar initialData={document}/>
          </div>
        )}

        {/* Main Content Area (Shares the remaining space) */}
        <div
          className={cn(
            "flex flex-1 overflow-hidden transition-all duration-300",
            isPresentationMode && "bg-white dark:bg-black"
          )}
        >
          {/* Editor Workspace (Scrollable) */}
          <div className="flex-1 overflow-y-auto bg-muted/40 dark:bg-neutral-900 flex justify-center px-2 py-4 sm:px-6 sm:py-8 lg:px-10">
            <div
              className={cn(
                "shadow-2xl transition-all duration-300 h-fit mb-16 w-full",
                "bg-white dark:bg-neutral-950",
                isLandscape
                  ? "min-h-[55vh] max-w-full sm:min-h-[70vh] sm:max-w-[1100px] lg:min-h-[850px] lg:max-w-[1200px] xl:max-w-[1320px]"
                  : "min-h-[60vh] max-w-full sm:min-h-[80vh] sm:max-w-[980px] lg:min-h-[1200px] lg:max-w-[1100px] xl:max-w-[1200px]"
              )}
              style={{ zoom: zoom / 100 }}
            >
              {/* MUCH SMALLER PADDING: px-12 gives the text a very wide writing area */}
              <div className="w-full h-full px-3 py-5 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
                <Editor user={user} initialContent={document.role === "owner" ? document.initialContent : null} />
              </div>
            </div>
          </div>

          {/* Right Side AI Panel */}
          {!isPresentationMode && isAiSidebarOpen && (
            <AiSidebar />
          )}
        </div>
      </div>

      {/* Exit Presentation Mode Button */}
      {isPresentationMode && (
        <Button
          onClick={togglePresentationMode}
          variant="outline"
          className="fixed bottom-8 right-8 z-50 rounded-full shadow-lg hover:bg-muted gap-2 px-6"
        >
          <EyeOff className="size-4" />
          Exit Preview
        </Button>
      )}
    </Room>
  );
}
