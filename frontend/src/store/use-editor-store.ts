import { create } from "zustand";
import { type Editor } from "@tiptap/react";

interface EditorStore {
  editor: Editor | null;
  isPresentationMode: boolean;
  zoom: number;
  isAiSidebarOpen: boolean;
  isGrammarOpen: boolean;
  isNavigationOpen: boolean;
  isSpellingOn: boolean;
  /** The find panel, with or without its replace row. */
  findPanel: "find" | "replace" | null;

  setEditor: (editor: Editor | null) => void;
  togglePresentationMode: () => void;
  setZoom: (zoom: number) => void;
  toggleAiSidebar: () => void;
  toggleGrammar: () => void;
  toggleNavigation: () => void;
  toggleSpelling: () => void;
  setFindPanel: (findPanel: EditorStore["findPanel"]) => void;
}

export const useEditorStore = create<EditorStore>((set) => ({
  editor: null,
  isPresentationMode: false,
  zoom: 100,
  isAiSidebarOpen: false,
  isGrammarOpen: false,
  isNavigationOpen: false,
  isSpellingOn: true,
  findPanel: null,

  setEditor: (editor) => set({ editor }),
  togglePresentationMode: () => set((state) => ({ isPresentationMode: !state.isPresentationMode })),
  setZoom: (zoom) => set({ zoom: Math.min(200, Math.max(50, Math.round(zoom))) }),
  // The two panels share the space on the right.
  toggleAiSidebar: () => set((state) => ({ isAiSidebarOpen: !state.isAiSidebarOpen, isGrammarOpen: false })),
  toggleGrammar: () => set((state) => ({ isGrammarOpen: !state.isGrammarOpen, isAiSidebarOpen: false })),
  toggleNavigation: () => set((state) => ({ isNavigationOpen: !state.isNavigationOpen })),
  toggleSpelling: () => set((state) => ({ isSpellingOn: !state.isSpellingOn })),
  setFindPanel: (findPanel) => set({ findPanel }),
}));
