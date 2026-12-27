import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SparklesIcon, CopyIcon, CheckIcon, Loader2Icon, ArrowRightToLineIcon } from "lucide-react";
import { useEditorStore } from "@/store/use-editor-store";
import { api, errorText } from "@/lib/api";
import { textToContent } from "@/lib/text-to-content";
import { useT } from "@/lib/i18n";

export const AiSidebar = () => {
  const t = useT();
  const { editor, toggleAiSidebar } = useEditorStore();
  const [prompt, setPrompt] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    
    setIsLoading(true);
    setResponse("");
    setError("");

    try {
      setResponse((await api.ai.generate(prompt, editor?.getText().slice(0, 100_000) ?? "")).text);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setIsLoading(false);
    }
  };

  const handleInsert = () => {
    if (editor && response) {
      // Inserts the AI response wherever the user's cursor currently is
      editor.chain().focus().insertContent(textToContent(response)).run();
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(response);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col border-s border-border bg-card sm:static sm:h-full sm:w-[350px] sm:shrink-0">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
        <div className="flex items-center gap-2 text-foreground font-semibold">
          <SparklesIcon className="size-4 text-primary" />
          {t("BharatDocs AI")}
        </div>
        <button onClick={toggleAiSidebar} aria-label={t("Close AI")} className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground text-xl leading-none">
          &times;
        </button>
      </div>

      {/* Input Area */}
      <div className="p-4 border-b border-border flex flex-col gap-3">
        <Textarea
          placeholder={t("Ask AI to write, rewrite, or summarize anything...")}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="resize-none h-28 text-sm bg-background"
        />
        <Button 
          onClick={handleGenerate} 
          disabled={isLoading || !prompt.trim()}
          className="w-full gap-2"
        >
          {isLoading ? <Loader2Icon className="size-4 animate-spin" /> : <SparklesIcon className="size-4" />}
          {t(isLoading ? "Generating..." : "Generate")}
        </Button>
      </div>

      {/* Output Area */}
      <div className="flex-1 p-4 overflow-y-auto bg-muted/10">
        {response ? (
          <div className="flex flex-col gap-4">
            <div className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
              {response}
            </div>
            
            <div className="flex items-center gap-2 mt-2">
              <Button onClick={handleInsert} size="sm" variant="default" className="flex-1 gap-2">
                <ArrowRightToLineIcon className="size-4" /> {t("Insert in document")}
              </Button>
              <Button aria-label={t("Copy")} onClick={handleCopy} size="sm" variant="outline" className="px-3">
                {isCopied ? <CheckIcon className="size-4 text-green-500" /> : <CopyIcon className="size-4" />}
              </Button>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
            <SparklesIcon className="size-10 mb-2 opacity-20" />
            <p role={error ? "alert" : undefined} className="text-sm text-center px-4">{t(error || "Type a prompt above to generate content.")}</p>
          </div>
        )}
      </div>
    </div>
  );
};
