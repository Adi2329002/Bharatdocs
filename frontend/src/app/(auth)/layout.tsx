"use client";

import Link from "next/link";
import { Brand, Mandala, PrintBorder, PrintField } from "@/components/brand";
import { GreetingArch, GreetingBand } from "@/components/greeting-arch";
import { LanguageSelect } from "@/components/language-select";
import ThemeToggle from "@/components/ui/theme-toggle";
import { useT } from "@/lib/i18n";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <main className="flex min-h-dvh flex-col bg-background lg:flex-row">
      <section className="sticky top-0 hidden h-dvh w-[46%] flex-col items-center justify-center gap-[4vh] overflow-hidden bg-[hsl(var(--print-ground))] px-8 text-[hsl(var(--print-cloth))] lg:flex">
        <PrintField className="opacity-[0.13]" />
        {/* Darker towards the edges, so the lit arch stands out. */}
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,transparent_25%,hsl(221_62%_11%/0.75))]" />
        <PrintBorder className="absolute inset-x-0 top-0" />
        <GreetingArch />
        <h2 className="relative max-w-md text-balance text-center font-display text-2xl leading-snug xl:text-3xl">{t("Type in English letters. Write in your own script.")}</h2>
        <PrintBorder className="absolute inset-x-0 bottom-0" />
      </section>

      <GreetingBand className="lg:hidden" />
      <section className="relative flex flex-1 flex-col overflow-hidden px-4 py-4 sm:px-8">
        <Mandala className="absolute -bottom-72 -end-72 size-[44rem] opacity-[0.07] dark:opacity-[0.1]" />
        <div className="relative flex items-center justify-between gap-3">
          <Link href="/" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Brand /></Link>
          <div className="flex items-center gap-2">
            <LanguageSelect className="h-8" />
            <ThemeToggle />
          </div>
        </div>
        <div className="relative flex flex-1 items-center justify-center py-8">
          <div className="flex w-full max-w-md justify-center rounded-2xl border border-border bg-card px-5 py-8 shadow-[0_24px_60px_-28px_hsl(221_58%_23%/0.45)] sm:px-10 sm:py-10">{children}</div>
        </div>
      </section>
    </main>
  );
}
