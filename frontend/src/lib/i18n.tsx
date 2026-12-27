"use client";

import { createContext, type ReactNode, useCallback, useContext, useState, useSyncExternalStore } from "react";
import { type Language, type LanguageState, LANGUAGES, type Messages, useLanguageStore } from "@/store/use-language-store";

type Values = Record<string, string | number>;

/** Text with no translation, such as a name or a date, stays as it is. */
function translate(messages: Messages, text: string, values?: Values) {
  const found = Object.hasOwn(messages, text) ? messages[text] : text;
  return values ? found.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole)) : found;
}

/** Translates outside components. The English text is the key: t("{n} replaced", { n: 3 }). */
export const t = (text: string, values?: Values) => translate(useLanguageStore.getState().messages, text, values);

const FirstLanguage = createContext<LanguageState>({ language: LANGUAGES[0], messages: {} });

/** Gives the server's page the saved language too, so nothing appears in English first. */
export function LanguageProvider({ first, children }: { first: LanguageState; children: ReactNode }) {
  useState(() => {
    if (typeof window !== "undefined") useLanguageStore.setState(first);
  });
  return <FirstLanguage.Provider value={first}>{children}</FirstLanguage.Provider>;
}

export function useLanguage(): LanguageState {
  const first = useContext(FirstLanguage);
  return useSyncExternalStore(useLanguageStore.subscribe, useLanguageStore.getState, () => first);
}

/** Translates inside components, which draw again when the language changes. */
export function useT() {
  const { messages } = useLanguage();
  return useCallback((text: string, values?: Values) => translate(messages, text, values), [messages]);
}

export const formatDate = (date: string | Date, { locales }: Language, options?: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleString(locales, options ?? { dateStyle: "medium", timeStyle: "short" });
