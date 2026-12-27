"use client";

import { type FormEvent, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PrintBorder } from "@/components/brand";
import { cleanCode, CodeInput } from "@/components/code-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { useT } from "@/lib/i18n";

type Step = { name: "password" } | { name: "scan"; address: string; codes: string[] } | { name: "codes"; codes: string[] };

function download(codes: string[]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([`BharatDocs\n\n${codes.join("\n")}\n`], { type: "text/plain" }));
  link.download = "bharatdocs-backup-codes.txt";
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Password, then the QR code and a first code to prove the app works, then the backup codes. */
function Steps({ isOn, onClose }: { isOn: boolean; onClose: () => void }) {
  const t = useT();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>({ name: "password" });
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const attempt = async (action: () => Promise<void>) => {
    setError("");
    setIsBusy(true);
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    }
    setIsBusy(false);
  };
  const refreshUser = () => queryClient.invalidateQueries({ queryKey: ["me"] });

  const onPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    void attempt(async () => {
      if (!isOn) {
        const { totpURI, backupCodes } = await api.auth.twoFactor.setUp(password);
        setStep({ name: "scan", address: totpURI, codes: backupCodes });
      } else if (button?.value === "off") {
        await api.auth.twoFactor.turnOff(password);
        await refreshUser();
        toast.success(t("Two-factor login is now off"));
        onClose();
      } else {
        setStep({ name: "codes", codes: await api.auth.twoFactor.newBackupCodes(password) });
      }
    });
  };

  const problem = error && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{t(error)}</p>;

  if (step.name === "codes") {
    return (
      <div className="grid gap-5 px-6 pb-6 pt-5">
        <DialogHeader className="pe-6 text-start">
          <DialogTitle>{t("Save your backup codes")}</DialogTitle>
          <DialogDescription>{t("If you lose your phone, each of these lets you sign in once. Keep them somewhere safe; they are not shown again.")}</DialogDescription>
        </DialogHeader>
        <ul dir="ltr" className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-border bg-muted/50 p-4 text-center font-mono text-sm">
          {step.codes.map((code) => <li key={code}>{code}</li>)}
        </ul>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => navigator.clipboard.writeText(step.codes.join("\n")).then(() => toast.success(t("Copied")), () => toast.error(t("Something went wrong")))}>{t("Copy")}</Button>
          <Button variant="outline" onClick={() => download(step.codes)}>{t("Download")}</Button>
          <Button onClick={onClose}>{t("Done")}</Button>
        </div>
      </div>
    );
  }

  if (step.name === "scan") {
    const { address, codes } = step;
    return (
      <form
        className="grid gap-5 px-6 pb-6 pt-5"
        onSubmit={(event) => {
          event.preventDefault();
          const code = cleanCode(String(new FormData(event.currentTarget).get("code")));
          void attempt(async () => {
            await api.auth.twoFactor.verify({ code });
            setStep({ name: "codes", codes });
            await refreshUser();
          });
        }}
      >
        <DialogHeader className="pe-6 text-start">
          <DialogTitle>{t("Two-factor login")}</DialogTitle>
          <DialogDescription>{t("Scan this with your authenticator app, then enter the 6-digit code it shows.")}</DialogDescription>
        </DialogHeader>
        {/* Always dark on white: many apps cannot read the reverse. */}
        <div className="justify-self-center rounded-md border border-border bg-white p-3">
          <QRCodeSVG value={address} size={176} title={t("Two-factor login")} />
        </div>
        <p className="text-center text-xs text-muted-foreground">
          {t("Or type this key into the app:")}
          <code dir="ltr" className="mt-1 block select-all break-all font-mono text-sm text-foreground">{new URL(address).searchParams.get("secret")?.match(/.{1,4}/g)?.join(" ")}</code>
        </p>
        <label className="grid gap-1.5 text-sm font-medium">
          {t("6-digit code")}
          <CodeInput aria-invalid={!!error} />
        </label>
        {problem}
        <Button type="submit" disabled={isBusy} className="justify-self-end">{t("Turn on")}</Button>
      </form>
    );
  }

  return (
    <form onSubmit={onPassword} className="grid gap-5 px-6 pb-6 pt-5">
      <DialogHeader className="pe-6 text-start">
        <DialogTitle>{t("Two-factor login")}</DialogTitle>
        <DialogDescription>
          {t(isOn ? "Two-factor login is on. Your password is needed to change it." : "After your password, you will also enter a code from an app on your phone, such as Aegis or Google Authenticator.")}
        </DialogDescription>
      </DialogHeader>
      <label className="grid gap-1.5 text-sm font-medium">
        {t("Password")}
        <Input name="password" type="password" autoComplete="current-password" maxLength={128} required autoFocus aria-invalid={!!error} />
      </label>
      {problem}
      <div className="flex flex-wrap justify-end gap-2">
        {isOn ? (
          <>
            {/* First, so that the Enter key does not turn it off. */}
            <Button type="submit" variant="outline" value="codes" disabled={isBusy}>{t("New backup codes")}</Button>
            <Button type="submit" value="off" disabled={isBusy} className="bg-red-700 text-white hover:bg-red-800">{t("Turn off")}</Button>
          </>
        ) : (
          <Button type="submit" disabled={isBusy}>{t("Continue")}</Button>
        )}
      </div>
    </form>
  );
}

/** Turns two-factor login on or off, and makes new backup codes. */
export function TwoFactorDialog({ isOn, isOpen, onOpenChange }: { isOn: boolean; isOpen: boolean; onOpenChange: (isOpen: boolean) => void }) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md gap-0 overflow-y-auto rounded-lg bg-card p-0 [&>button]:top-7"
        // A click beside the dialog must not lose backup codes that are shown only once.
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.querySelector<HTMLElement>("[data-account-menu]")?.focus();
        }}
      >
        <PrintBorder />
        <Steps isOn={isOn} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
