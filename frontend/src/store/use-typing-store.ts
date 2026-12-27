import { create } from "zustand";

/** What happens to English typed in a document: its meaning is translated, only its letters change, or nothing. */
export type Typing = "translate" | "letters" | "english";

const KEY = "bharatdocs-typing";

interface TypingStore {
  /** Null until the person chooses. */
  chosen: Typing | null;
  /** The languages this server can translate into. */
  translatable: string[];
}

export const useTypingStore = create<TypingStore>(() => {
  const saved = typeof window === "undefined" ? null : localStorage.getItem(KEY);
  return { chosen: saved === "translate" || saved === "letters" || saved === "english" ? saved : null, translatable: [] };
});

/** Translates unless the person chose otherwise, where the server can. */
export function typingFor({ chosen, translatable }: TypingStore, languageCode: string): Typing {
  if (languageCode === "en-IN") return "english";
  const wanted = chosen ?? "translate";
  return wanted === "translate" && !translatable.includes(languageCode) ? "letters" : wanted;
}

export function chooseTyping(chosen: Typing) {
  localStorage.setItem(KEY, chosen);
  useTypingStore.setState({ chosen });
}
