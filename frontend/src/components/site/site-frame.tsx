"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand, PrintBorder } from "@/components/brand";
import { LanguageSelect } from "@/components/language-select";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ui/theme-toggle";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const SOURCE_CODE = "https://github.com/Adi2329002/Bharatdocs";

const focusRing = "rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The top and bottom of the public pages. */
export function SiteFrame({ isSignedIn, children }: { isSignedIn: boolean; children: ReactNode }) {
  const t = useT();
  const pathname = usePathname();
  // For people who are signed in, "/" is their documents.
  const home = isSignedIn ? "/home" : "/";
  const pages = [
    { href: home, label: "Home" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];
  const account = isSignedIn ? { href: "/", label: "My documents" } : { href: "/signin", label: "Sign in" };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-50 border-b border-border bg-card">
        <PrintBorder />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <Link href={home} className={cn("my-3", focusRing)}><Brand /></Link>
          <nav aria-label={t("Pages")} className="order-last flex w-full items-center gap-5 md:order-none md:w-auto">
            {pages.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn("border-b-[3px] py-2.5 text-sm font-medium md:py-4", focusRing, pathname === href ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}
              >
                {t(label)}
              </Link>
            ))}
            <Link href={account.href} className={cn("ms-auto py-2.5 text-sm font-semibold text-primary md:hidden", focusRing)}>{t(account.label)}</Link>
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <LanguageSelect className="h-8" />
            <ThemeToggle />
            <Button asChild className="max-md:hidden"><Link href={account.href}>{t(account.label)}</Link></Button>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col">{children}</main>

      <footer className="bg-[hsl(var(--print-ground))] text-[hsl(var(--print-cloth))]">
        <PrintBorder />
        <div className="mx-auto flex max-w-6xl flex-col gap-x-10 gap-y-5 px-4 py-8 text-sm sm:px-6 md:flex-row md:items-center">
          <p className="max-w-md opacity-80">{t("A word processor for writing in Indian languages, alone or together.")}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-3 md:ms-auto">
            {pages.map(({ href, label }) => <li key={href}><Link href={href} className={cn("hover:underline", focusRing)}>{t(label)}</Link></li>)}
            <li><a href={SOURCE_CODE} className={cn("hover:underline", focusRing)}>{t("Source code")}</a></li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
