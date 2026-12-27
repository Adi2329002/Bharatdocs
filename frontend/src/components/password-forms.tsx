"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/api";
import { useT } from "@/lib/i18n";

/** One field and one button, replaced by a message once it has worked. */
function OneFieldForm({ title, intro, action, done, submit, children }: {
  title: string;
  intro?: string;
  action: string;
  done: string;
  submit: (form: FormData) => Promise<unknown>;
  children: ReactNode;
}) {
  const t = useT();
  const [error, setError] = useState("");
  const [state, setState] = useState<"open" | "busy" | "done">("open");

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setState("busy");
    try {
      await submit(new FormData(event.currentTarget));
      setState("done");
    } catch (e) {
      setError(errorText(e));
      setState("open");
    }
  };

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-3xl">{t(title)}</h1>
      {state === "done" ? (
        <p role="status" className="mt-4 text-sm">{t(done)}</p>
      ) : (
        <>
          {intro && <p className="mt-1 text-sm text-muted-foreground">{t(intro)}</p>}
          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
            {children}
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(error)}</p>}
            <Button type="submit" size="lg" disabled={state === "busy"}>{t(state === "busy" ? "Please wait..." : action)}</Button>
          </form>
        </>
      )}
      <p className="mt-6 text-sm">
        <Link href="/signin" className="font-medium text-primary hover:underline">{t("Back to sign in")}</Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const t = useT();
  return (
    <OneFieldForm
      title="Reset your password"
      intro="Enter your email and we will send you a link to choose a new password."
      action="Send link"
      done="If that address has an account, the link is on its way. It works for one hour."
      submit={(form) => api.auth.requestPasswordReset(String(form.get("email")).trim())}
    >
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("Email")}
        <Input className="h-11" name="email" type="email" autoComplete="email" required />
      </label>
    </OneFieldForm>
  );
}

/** Opened from the link in the email, which adds ?token= to the address. */
export function ResetPasswordForm() {
  const t = useT();
  const token = useSearchParams().get("token");

  if (!token) {
    return (
      <div className="w-full max-w-sm">
        <h1 className="font-display text-3xl">{t("Reset your password")}</h1>
        <p role="alert" className="mt-4 text-sm">{t("This link has expired or was already used. Ask for a new one.")}</p>
        <Button asChild size="lg" className="mt-6"><Link href="/forgot-password">{t("Send link")}</Link></Button>
      </div>
    );
  }
  return (
    <OneFieldForm
      title="Choose a new password"
      action="Save password"
      done="Your password is changed and every device is signed out. Sign in with the new password."
      submit={(form) => api.auth.resetPassword(token, String(form.get("password")))}
    >
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("New password")}
        <Input className="h-11" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
        <span className="text-xs font-normal text-muted-foreground">{t("At least 8 characters")}</span>
      </label>
    </OneFieldForm>
  );
}
