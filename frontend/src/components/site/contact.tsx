"use client";

import { type FormEvent, useState } from "react";
import { Mandala } from "@/components/brand";
import { SOURCE_CODE } from "@/components/site/site-frame";
import { useSignInOptions } from "@/components/social-sign-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText } from "@/lib/api";
import { useT } from "@/lib/i18n";

const label = "flex flex-col gap-1.5 text-sm font-medium";

function ContactForm() {
  const t = useT();
  const [state, setState] = useState<"open" | "busy" | "sent">("open");
  const [error, setError] = useState("");

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    setError("");
    setState("busy");
    try {
      await api.contact({ name: text("name"), email: text("email"), message: text("message"), website: text("website") });
      setState("sent");
    } catch (e) {
      setError(errorText(e));
      setState("open");
    }
  };

  if (state === "sent") return <p role="status" className="text-lg">{t("Thank you. Your message has been sent.")}</p>;
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className={label}>{t("Name")}<Input className="h-11" name="name" autoComplete="name" required maxLength={100} /></label>
      <label className={label}>{t("Email")}<Input className="h-11" name="email" type="email" autoComplete="email" required maxLength={200} /></label>
      <label className={label}>{t("Message")}<Textarea className="min-h-40" name="message" required maxLength={5000} /></label>
      {/* People never see this; robots that fill in everything give themselves away. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="sr-only" />
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{t(error)}</p>}
      <Button type="submit" size="lg" disabled={state === "busy"}>{t(state === "busy" ? "Please wait..." : "Send message")}</Button>
    </form>
  );
}

export function Contact() {
  const t = useT();
  const { data: options, isPending } = useSignInOptions();
  return (
    <div className="relative flex-1 overflow-hidden">
      <Mandala className="absolute -bottom-72 -end-72 size-[44rem] opacity-[0.07] dark:opacity-[0.1]" />
      <div className="relative mx-auto grid max-w-6xl gap-x-14 gap-y-8 px-4 py-14 sm:px-6 sm:py-20 md:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl sm:leading-tight">{t("Contact us")}</h1>
          <p className="mt-4 max-w-[45ch] text-lg leading-relaxed text-muted-foreground">{t("Questions, ideas or a wrong translation? Write to us.")}</p>
          <a href={`${SOURCE_CODE}/issues`} className="mt-5 inline-block rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t("Report a problem on GitHub")}</a>
        </div>
        <div className="min-h-[26rem]">
          {!isPending && (
            <div className="rounded-2xl border border-border bg-card px-5 py-8 shadow-[0_24px_60px_-28px_hsl(221_58%_23%/0.45)] sm:px-8">
              {options?.contact ? <ContactForm /> : <p>{t("The contact form is not set up yet. Please write to us on GitHub.")}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
