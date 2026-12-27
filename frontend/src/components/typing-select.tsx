"use client";

import { useLanguage, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { chooseTyping, type Typing, typingFor, useTypingStore } from "@/store/use-typing-store";

/** What typing in English letters does. Hidden while the language is English. */
export function TypingSelect({ className }: { className?: string }) {
  const t = useT();
  const { language } = useLanguage();
  const store = useTypingStore();
  if (language.code === "en-IN") return null;
  const canTranslate = store.translatable.includes(language.code);
  return (
    <select
      aria-label={t("When I type in English")}
      title={t("Translation happens when you end a sentence with . ? ! or Enter.")}
      value={typingFor(store, language.code)}
      onChange={(e) => chooseTyping(e.target.value as Typing)}
      className={cn("h-7 truncate rounded border border-input bg-background px-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring", className)}
    >
      <option value="translate" disabled={!canTranslate}>{t("Translate the meaning")}</option>
      <option value="letters">{t("Change only the letters")}</option>
      <option value="english">{t("Keep English")}</option>
    </select>
  );
}
