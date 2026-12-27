"use client";

import { useQuery } from "@tanstack/react-query";
import { api, type SignInProvider } from "@/lib/api";

export const PROVIDERS: { id: SignInProvider; name: string }[] = [
  { id: "google", name: "Google" },
  { id: "microsoft", name: "Microsoft" },
];

export function ProviderLogo({ id, className = "size-[18px]" }: { id: SignInProvider; className?: string }) {
  if (id === "microsoft") {
    return (
      <svg aria-hidden viewBox="0 0 21 21" className={className}>
        <path fill="#f25022" d="M0 0h10v10H0z" /><path fill="#7fba00" d="M11 0h10v10H11z" /><path fill="#00a4ef" d="M0 11h10v10H0z" /><path fill="#ffb900" d="M11 11h10v10H11z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={className}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export const useSignInOptions = () => useQuery({ queryKey: ["sign-in-providers"], queryFn: api.auth.providers, staleTime: Infinity });

/** The providers whose keys are set on this server. */
export function useSignInProviders() {
  const { data } = useSignInOptions();
  return PROVIDERS.filter(({ id }) => data?.[id]);
}

/** Whether this server can send emails. */
export const useCanResetPassword = () => !!useSignInOptions().data?.email;

/** What went wrong at Google or Microsoft, from the code they or we put in the address. */
export function providerProblem(code: string) {
  if (code === "account_not_linked") return "You already have an account with this email. Sign in with your password, then connect Google or Microsoft in the account menu.";
  if (code === "email_not_verified") return "Please confirm your email address first. We sent you a link.";
  if (code === "TOKEN_EXPIRED" || code === "INVALID_TOKEN") return "This link has expired. Sign in to get a new one.";
  if (code === "access_denied") return "Sign-in was cancelled.";
  if (/email.*(match|different)|different.*email/i.test(code)) return "That account uses a different email address.";
  return "Could not sign in that way. Please try again.";
}
