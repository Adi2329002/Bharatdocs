"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, FileText, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { providerProblem, ProviderLogo, useSignInProviders } from "@/components/social-sign-in";
import { TwoFactorDialog } from "@/components/two-factor-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api, errorMessage, type SignInProvider, type User } from "@/lib/api";
import { t as translateNow, useT } from "@/lib/i18n";

export function UserMenu({ user }: { user: User }) {
  const t = useT();
  const pathname = usePathname();

  const [isOpen, setIsOpen] = useState(false);
  const [isTwoFactorOpen, setIsTwoFactorOpen] = useState(false);
  const providers = useSignInProviders();
  const { data: connected } = useQuery({ queryKey: ["connected-accounts"], queryFn: api.auth.connected, enabled: isOpen });
  // The code follows the password, so it is of no use to people who only sign in with Google or Microsoft.
  const hasPassword = connected?.some(({ providerId }) => providerId === "credential");

  // Google and Microsoft come back to this page, with the problem in the address if there was one.
  useEffect(() => {
    const problem = new URLSearchParams(window.location.search).get("error");
    if (!problem) return;
    toast.error(translateNow(providerProblem(problem)));
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const onConnect = async (provider: SignInProvider) => {
    try {
      window.location.href = (await api.auth.connect(provider, pathname)).url;
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const onSignOut = async () => {
    try {
      await api.auth.signOut();
      // A full page load drops everything cached for this user.
      window.location.href = "/signin";
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <>
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          data-account-menu
          aria-label={t("Account menu")}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold uppercase text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {Array.from(user.name || user.email)[0]}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="z-[60] w-60 p-1">
        <div className="border-b border-border px-2 py-2">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        {pathname !== "/" && (
          <Link href="/" className="mt-1 flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted">
            <FileText className="size-4 text-muted-foreground" /> {t("My documents")}
          </Link>
        )}
        {connected && providers.map(({ id, name }) => {
          const isConnected = connected.some(({ providerId }) => providerId === id);
          return (
            <button key={id} disabled={isConnected} onClick={() => onConnect(id)} className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-start text-sm enabled:hover:bg-muted">
              <ProviderLogo id={id} className="size-4" /> {t(isConnected ? "{name} connected" : "Connect {name}", { name: t(name) })}
              {isConnected && <Check className="ms-auto size-4 text-primary" />}
            </button>
          );
        })}
        {hasPassword && (
          <button
            onClick={() => {
              setIsOpen(false);
              setIsTwoFactorOpen(true);
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-muted"
          >
            <ShieldCheck className="size-4 text-muted-foreground" /> {t("Two-factor login")}
            {user.twoFactorEnabled && <span className="ms-auto text-xs font-medium text-primary">{t("On")}</span>}
          </button>
        )}
        <button
          onClick={onSignOut}
          className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-muted"
        >
          <LogOut className="size-4 text-muted-foreground" /> {t("Sign out")}
        </button>
      </PopoverContent>
    </Popover>
    <TwoFactorDialog isOn={user.twoFactorEnabled} isOpen={isTwoFactorOpen} onOpenChange={setIsTwoFactorOpen} />
    </>
  );
}
