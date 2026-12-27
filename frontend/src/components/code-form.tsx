"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError, errorText } from "@/lib/api";
import { useT } from "@/lib/i18n";

const START_AGAIN = "Sign-in took too long or had too many wrong codes. Please sign in again.";

/** People may type "123 456". */
export const cleanCode = (code: string) => code.replace(/\s/g, "");

/** The field for the six digits from the authenticator app. Phones offer the number keys. */
export function CodeInput({ className = "", ...props }: React.ComponentProps<typeof Input>) {
  return <Input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\s*(\d\s*){6}" maxLength={12} required autoFocus dir="ltr" className={`h-12 text-center font-mono text-xl tracking-[0.3em] ${className}`} {...props} />;
}

/** The second step of signing in, for people who turned on two-factor login. */
export function CodeForm({ onSignedIn, onBack }: { onSignedIn: () => void; onBack: (problem?: string) => void }) {
  const t = useT();
  const [isBackup, setIsBackup] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = { code: cleanCode(String(form.get("code"))), trustDevice: form.has("trust") };
    setError("");
    setIsSubmitting(true);
    try {
      await (isBackup ? api.auth.twoFactor.verifyBackup(input) : api.auth.twoFactor.verify(input));
      onSignedIn();
    } catch (e) {
      const problem = errorText(e);
      if (e instanceof ApiError && problem === START_AGAIN) return onBack(problem);
      setError(problem);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-3xl">{t("Enter your code")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t(isBackup ? "Type one of the backup codes you saved. Each works once." : "Open your authenticator app and type the 6-digit code for BharatDocs.")}
      </p>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t(isBackup ? "Backup code" : "6-digit code")}
          {isBackup ? (
            <Input key="backup" name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={40} required autoFocus dir="ltr" className="h-12 text-center font-mono text-lg" />
          ) : (
            <CodeInput key="app" />
          )}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="trust" className="size-4 shrink-0 accent-primary" />
          {t("Do not ask again on this device for 30 days")}
        </label>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(error)}</p>}
        <Button type="submit" size="lg" disabled={isSubmitting}>{t(isSubmitting ? "Please wait..." : "Sign in")}</Button>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-x-6 gap-y-3 text-sm font-medium text-primary">
        <button
          className="hover:underline"
          onClick={() => {
            setIsBackup(!isBackup);
            setError("");
          }}
        >
          {t(isBackup ? "Use the authenticator app" : "Use a backup code")}
        </button>
        <button className="hover:underline" onClick={() => onBack()}>{t("Back to sign in")}</button>
      </div>
    </div>
  );
}
