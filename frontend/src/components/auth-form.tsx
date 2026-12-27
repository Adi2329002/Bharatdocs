"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";

/** Only paths inside this app, so a crafted link cannot send people to another site after login. */
function safeNextPath(next: string | null) {
  if (!next) return "/";
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search : "/";
}

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const isSignUp = mode === "signup";
  const router = useRouter();
  const next = useSearchParams().get("next");
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setError("");
    setIsSubmitting(true);
    try {
      if (isSignUp) await api.auth.signUp({ name: String(form.get("name")).trim(), email, password });
      else await api.auth.signIn({ email, password });
      queryClient.clear();
      router.replace(safeNextPath(next));
    } catch (e) {
      setError(errorMessage(e));
      setIsSubmitting(false);
    }
  };

  const otherPage = `${isSignUp ? "/signin" : "/signup"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl sm:p-8">
      <div className="mb-6 flex items-center justify-center gap-2 text-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="h-9 w-11 object-contain" />
        <span>
          <span className="font-bold text-[#F69836]">Bharat</span>
          <span className="text-[#2F87C7]">Docs</span>
        </span>
      </div>
      <h1 className="text-xl font-semibold">{isSignUp ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {isSignUp ? "Write and collaborate in Indian languages." : "Sign in to your documents."}
      </p>

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        {isSignUp && (
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Name
            <Input name="name" autoComplete="name" required maxLength={100} />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Email
          <Input name="email" type="email" autoComplete="email" required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Password
          <Input
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 8 : undefined}
            maxLength={128}
            required
          />
          {isSignUp && <span className="text-xs font-normal text-muted-foreground">At least 8 characters</span>}
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} className="bg-blue-600 text-white hover:bg-blue-700">
          {isSubmitting ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {isSignUp ? "Already have an account?" : "New to BharatDocs?"}{" "}
        <Link href={otherPage} className="font-medium text-blue-600 hover:underline dark:text-blue-400">
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
