import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/yatra-one/400.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/700.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/700.css";
import "@fontsource/noto-sans-gujarati/400.css";
import "@fontsource/noto-sans-gujarati/700.css";
import "@fontsource/noto-sans-gurmukhi/400.css";
import "@fontsource/noto-sans-gurmukhi/700.css";
import "@fontsource/noto-sans-kannada/400.css";
import "@fontsource/noto-sans-kannada/700.css";
import "@fontsource/noto-sans-malayalam/400.css";
import "@fontsource/noto-sans-malayalam/700.css";
import "@fontsource/noto-sans-oriya/400.css";
import "@fontsource/noto-sans-oriya/700.css";
import "@fontsource/noto-sans-sinhala/400.css";
import "@fontsource/noto-sans-sinhala/700.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-tamil/700.css";
import "@fontsource/noto-sans-telugu/400.css";
import "@fontsource/noto-sans-telugu/700.css";
import "@fontsource/noto-sans-arabic/400.css";
import "@fontsource/noto-sans-arabic/700.css";
import "./globals.css";
import { direction, findLanguage, htmlLanguage, LANGUAGE_COOKIE, loadMessages } from "@/store/use-language-store";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: "BharatDocs: the word processor for Indian languages", template: "%s | BharatDocs" },
  description: "Type in English letters and write in your own script. Translate, and work together live, in 15 Indian languages.",
};

// The keyboard makes the page shorter instead of covering it, so the toolbar and the cursor stay in view on phones.
export const viewport: Viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = findLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return (
    <html lang={htmlLanguage(language)} dir={direction(language)} suppressHydrationWarning>
      <body className="bg-background text-foreground transition-colors duration-200">
        <Providers language={{ language, messages: await loadMessages(language) }}>{children}</Providers>
      </body>
    </html>
  );
}
