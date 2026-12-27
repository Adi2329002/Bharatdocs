"use client";

import { toast } from "sonner";
import { t as translateNow, useLanguage, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { findLanguage, LANGUAGES, setLanguage } from "@/store/use-language-store";

export function LanguageSelect({ className }: { className?: string }) {
  const t = useT();
  const { language } = useLanguage();
  return (
    <select
      aria-label={t("Language")}
      title={t("Changes the language of the whole app.")}
      value={language.code}
      onChange={(e) => setLanguage(findLanguage(e.target.value)).catch(() => toast.error(translateNow("Could not reach the server. Please try again.")))}
      className={cn("h-7 rounded border border-input bg-background px-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring", className)}
    >
      {LANGUAGES.map(({ code, nativeName }) => <option key={code} value={code}>{nativeName}</option>)}
    </select>
  );
}
