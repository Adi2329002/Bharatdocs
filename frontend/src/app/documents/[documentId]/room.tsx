"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

const RoomContext = createContext<HocuspocusProvider | null>(null);

export function useRoom() {
  const provider = useContext(RoomContext);
  if (!provider) throw new Error("useRoom must be used inside <Room>");
  return provider;
}

/** Joins the document's live session and shows its children once the content has arrived. */
export function Room({ documentId, children }: { documentId: string; children: ReactNode }) {
  const t = useT();
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isActive = true;
    let current: HocuspocusProvider | undefined;

    api.documents
      .collabToken(documentId)
      .then(({ url }) => {
        if (!isActive) return;
        const next: HocuspocusProvider = new HocuspocusProvider({
          url,
          name: documentId,
          // Asked for on every (re)connect, because each token is short-lived.
          token: async () => (await api.documents.collabToken(documentId)).token,
          onSynced: () => isActive && setProvider(next),
          onStatus: ({ status }) => isActive && setIsOffline(status !== "connected"),
          onAuthenticationFailed: () => isActive && setError("You no longer have access to this document."),
        });
        current = next;
      })
      .catch(() => isActive && setError("Could not open the document. Please reload the page."));

    return () => {
      isActive = false;
      setProvider(null);
      current?.destroy();
    };
  }, [documentId]);

  if (error) return <div className="flex min-h-screen items-center justify-center">{t(error)}</div>;
  if (!provider) return <div className="flex min-h-screen items-center justify-center">{t("Opening document...")}</div>;

  return (
    <RoomContext.Provider value={provider}>
      {isOffline && (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-amber-500 px-4 py-2 text-sm font-medium text-black shadow-lg">
          {t("Connection lost. Keep this tab open; your changes will sync when it returns.")}
        </div>
      )}
      {children}
    </RoomContext.Provider>
  );
}
