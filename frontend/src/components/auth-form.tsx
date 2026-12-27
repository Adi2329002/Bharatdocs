"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { providerProblem, ProviderLogo, useCanResetPassword, useSignInProviders } from "@/components/social-sign-in";
import { CodeForm } from "@/components/code-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError, errorText, type SignInProvider } from "@/lib/api";
import { useT } from "@/lib/i18n";

/** Only paths inside this app, so a crafted link cannot send people to another site after login. */
function safeNextPath(next: string | null) {
  if (!next) return "/";
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/";
}

/** Shown until the person has opened the link in the email. */
function ConfirmEmail({ email, callbackURL, onBack }: { email: string; callbackURL: string; onBack: () => void }) {
  const t = useT();
  const [state, setState] = useState<"waiting" | "busy" | "sent">("waiting");
  const [error, setError] = useState("");

  const sendAgain = async () => {
    setError("");
    setState("busy");
    try {
      await api.auth.sendConfirmation(email, callbackURL);
      setState("sent");
    } catch (e) {
      setError(errorText(e));
      setState("waiting");
    }
  };

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-3xl">{t("Check your email")}</h1>
      <p role="status" className="mt-4 break-words text-sm">{t("We sent an email to {email}. Open the link in it to confirm your address, then sign in.", { email })}</p>
      {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{t(error)}</p>}
      {state === "sent" ? (
        <p role="status" className="mt-6 text-sm text-muted-foreground">{t("Sent again. Please also look in your spam folder.")}</p>
      ) : (
        <Button type="button" variant="outline" size="lg" disabled={state === "busy"} onClick={sendAgain} className="mt-6 w-full">
          {t(state === "busy" ? "Please wait..." : "Send it again")}
        </Button>
      )}
      <Link href={callbackURL.replace("confirmed=1&", "").replace("?confirmed=1", "")} onClick={onBack} className="mt-6 inline-block text-sm font-medium text-primary hover:underline">{t("Back to sign in")}</Link>
    </div>
  );
}

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const t = useT();
  const isSignUp = mode === "signup";
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const providerError = params.get("error");
  const providers = useSignInProviders();
  const canResetPassword = useCanResetPassword();
  const queryClient = useQueryClient();
  const [error, setError] = useState(providerError ? providerProblem(providerError) : "");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState("");
  const isConfirmed = params.has("confirmed") && !providerError;
  const callbackURL = `/signin?confirmed=1${next ? `&next=${encodeURIComponent(next)}` : ""}`;

  const onSignedIn = () => {
    queryClient.clear();
    router.replace(safeNextPath(next));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setError("");
    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const { token } = await api.auth.signUp({ name: String(form.get("name")).trim(), email, password, callbackURL });
        if (!token) {
          setUnconfirmedEmail(email);
          setIsSubmitting(false);
          return;
        }
      } else if ((await api.auth.signIn({ email, password, callbackURL })).twoFactorRedirect) {
        setNeedsCode(true);
        setIsSubmitting(false);
        return;
      }
      onSignedIn();
    } catch (e) {
      // Signing in has just sent a new link.
      if (e instanceof ApiError && e.message === "Email not verified") setUnconfirmedEmail(email);
      else setError(errorText(e));
      setIsSubmitting(false);
    }
  };

  const onProvider = async (provider: SignInProvider) => {
    setError("");
    setIsSubmitting(true);
    try {
      const { url } = await api.auth.signInWith(provider, safeNextPath(next), `/signin${next ? `?next=${encodeURIComponent(next)}` : ""}`);
      window.location.href = url;
    } catch (e) {
      setError(errorText(e));
      setIsSubmitting(false);
    }
  };

  const otherPage = `${isSignUp ? "/signin" : "/signup"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  if (unconfirmedEmail) return <ConfirmEmail email={unconfirmedEmail} callbackURL={callbackURL} onBack={() => setUnconfirmedEmail("")} />;
  if (needsCode) {
    return (
      <CodeForm
        onSignedIn={onSignedIn}
        onBack={(problem = "") => {
          setError(problem);
          setNeedsCode(false);
        }}
      />
    );
  }

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-3xl">{t(isSignUp ? "Create your account" : "Welcome back")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t(isSignUp ? "Write and collaborate in Indian languages." : "Sign in to your documents.")}
      </p>

      {isConfirmed && !error && <p role="status" className="mt-4 rounded-md bg-muted px-3 py-2 text-sm">{t("Your email address is confirmed. You can sign in now.")}</p>}

      {providers.length > 0 && (
        <div className="mt-6 grid gap-2.5">
          {providers.map(({ id, name }) => (
            <Button key={id} type="button" variant="outline" size="lg" disabled={isSubmitting} onClick={() => onProvider(id)} className="gap-3 bg-card">
              <ProviderLogo id={id} /> {t("Continue with {name}", { name: t(name) })}
            </Button>
          ))}
          <p className="mt-2.5 flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{t("or use your email")}</p>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        {isSignUp && (
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("Name")}
            <Input className="h-11" name="name" autoComplete="name" required maxLength={100} />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("Email")}
          <Input className="h-11" name="email" type="email" autoComplete="email" required />
        </label>
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          <label htmlFor="password">{t("Password")}</label>
          <div className="relative">
          <Input
            id="password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            className="h-11 pe-11"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 8 : undefined}
            maxLength={128}
            required
          />
          <button
            type="button"
            aria-label={t(isPasswordVisible ? "Hide password" : "Show password")}
            onClick={() => setIsPasswordVisible(!isPasswordVisible)}
            className="absolute inset-y-0 end-0 flex w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isPasswordVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
          </div>
          {isSignUp && <span className="text-xs font-normal text-muted-foreground">{t("At least 8 characters")}</span>}
          {!isSignUp && canResetPassword && (
            <Link href="/forgot-password" className="self-end text-xs font-medium text-primary hover:underline">{t("Forgot your password?")}</Link>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {t(error)}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} size="lg">
          {t(isSubmitting ? "Please wait..." : isSignUp ? "Create account" : "Sign in")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t(isSignUp ? "Already have an account?" : "New to BharatDocs?")}{" "}
        <Link href={otherPage} className="font-medium text-primary hover:underline">
          {t(isSignUp ? "Sign in" : "Create an account")}
        </Link>
      </p>
    </div>
  );
}
