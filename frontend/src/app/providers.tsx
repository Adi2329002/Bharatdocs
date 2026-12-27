"use client";

import { type ReactNode, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { AskDialog } from "@/components/ask-dialog";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api";
import { LanguageProvider } from "@/lib/i18n";
import type { LanguageState } from "@/store/use-language-store";

export function Providers({ language, children }: { language: LanguageState; children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Retry connection problems, not "sign in" or "not found" answers.
            retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status < 500),
          },
        },
      }),
  );

  return (
    <LanguageProvider first={language}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="bharatdocs-theme">
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        <AskDialog />
        <Toaster position="bottom-left" />
      </ThemeProvider>
    </LanguageProvider>
  );
}
