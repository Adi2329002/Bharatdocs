import { create } from "zustand";

export type Answers = Record<string, string>;

export interface Question {
  title: string;
  description?: string;
  /** The button that goes ahead, named after what it does. */
  action: string;
  /** For things that cannot be undone: a red button, and Cancel is selected first. */
  danger?: boolean;
  /** For messages with nothing to decide. */
  hideCancel?: boolean;
  fields?: { name: string; label: string; defaultValue?: string; placeholder?: string }[];
  /** Returns what is wrong with the answers, or nothing when they are fine. */
  validate?: (answers: Answers) => string | undefined;
}

interface AskStore {
  id: number;
  question: Question | null;
  isOpen: boolean;
  resolve: (answers: Answers | null) => void;
}

export const useAskStore = create<AskStore>(() => ({ id: 0, question: null, isOpen: false, resolve: () => {} }));

/**
 * Asks something in the app's own dialog (components/ask-dialog.tsx), in place of the browser's confirm and prompt.
 * Gives the field values, or null when the person cancels.
 */
export function ask(question: Question) {
  return new Promise<Answers | null>((resolve) => {
    if (useAskStore.getState().question) return resolve(null); // One question at a time.
    useAskStore.setState((state) => ({ id: state.id + 1, question, isOpen: true, resolve }));
  });
}
