import { t } from "@/lib/i18n";

export interface User {
  id: string;
  name: string;
  email: string;
  twoFactorEnabled: boolean;
}

export interface DocumentSummary {
  id: string;
  title: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetails extends DocumentSummary {
  ownerId: string;
  ownerName: string;
  initialContent: string | null;
  role: "owner" | "collaborator";
}

export interface VersionSummary {
  id: string;
  title: string;
  createdAt: string;
  authorName: string | null;
}

export interface Mistake {
  wrong: string;
  right: string;
  why: string;
}

export type SignInProvider = "google" | "microsoft";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isBlob = body instanceof Blob;
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined || isBlob ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : isBlob ? body : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? data?.message ?? "Could not reach the server. Please try again.");
  }
  return data as T;
}

export const api = {
  auth: {
    me: async () => (await request<{ user: User } | null>("/auth/get-session"))?.user ?? null,
    signIn: (input: { email: string; password: string; callbackURL: string }) => request<{ twoFactorRedirect?: boolean }>("/auth/sign-in/email", "POST", input),
    /** Without a token the address has to be confirmed first. The link in the email leads to callbackURL. */
    signUp: (input: { name: string; email: string; password: string; callbackURL: string }) =>
      request<{ token: string | null }>("/auth/sign-up/email", "POST", input),
    sendConfirmation: (email: string, callbackURL: string) => request("/auth/send-verification-email", "POST", { email, callbackURL }),
    providers: () => request<Record<SignInProvider | "email" | "contact", boolean>>("/sign-in-providers"),
    /** These two give the Google or Microsoft address to continue at. They come back to the given paths. */
    signInWith: (provider: SignInProvider, callbackURL: string, errorCallbackURL: string) =>
      request<{ url: string }>("/auth/sign-in/social", "POST", { provider, callbackURL, errorCallbackURL, disableRedirect: true }),
    connect: (provider: SignInProvider, callbackURL: string) =>
      request<{ url: string }>("/auth/link-social", "POST", { provider, callbackURL, errorCallbackURL: callbackURL, disableRedirect: true }),
    connected: () => request<{ providerId: string }[]>("/auth/list-accounts"),
    signOut: () => request("/auth/sign-out", "POST", {}),
    requestPasswordReset: (email: string) => request("/auth/request-password-reset", "POST", { email, redirectTo: "/reset-password" }),
    resetPassword: (token: string, newPassword: string) => request("/auth/reset-password", "POST", { token, newPassword }),
    twoFactor: {
      /** Gives the QR code's address and the backup codes. It is on once verify() has had a correct code. */
      setUp: (password: string) => request<{ totpURI: string; backupCodes: string[] }>("/auth/two-factor/enable", "POST", { password }),
      verify: (input: { code: string; trustDevice?: boolean }) => request("/auth/two-factor/verify-totp", "POST", input),
      verifyBackup: (input: { code: string; trustDevice?: boolean }) => request("/auth/two-factor/verify-backup-code", "POST", input),
      newBackupCodes: async (password: string) =>
        (await request<{ backupCodes: string[] }>("/auth/two-factor/generate-backup-codes", "POST", { password })).backupCodes,
      turnOff: (password: string) => request("/auth/two-factor/disable", "POST", { password }),
    },
  },
  contact: (input: { name: string; email: string; message: string; website: string }) => request("/contact", "POST", input),
  documents: {
    list: () => request<{ owned: DocumentSummary[]; shared: DocumentSummary[] }>("/documents"),
    get: (id: string) => request<DocumentDetails>(`/documents/${id}`),
    create: (input: { title: string; initialContent?: string }) =>
      request<{ id: string }>("/documents", "POST", input),
    rename: (id: string, title: string) => request(`/documents/${id}`, "PATCH", { title }),
    remove: (id: string) => request(`/documents/${id}`, "DELETE"),
    invite: (id: string, email: string) => request(`/documents/${id}/collaborators`, "POST", { email }),
    collabToken: (id: string) => request<{ token: string; url: string }>(`/documents/${id}/collab-token`),
    versions: (id: string) => request<VersionSummary[]>(`/documents/${id}/versions`),
    version: (id: string, versionId: string) =>
      request<{ id: string; title: string; content: string }>(`/documents/${id}/versions/${versionId}`),
    saveVersion: (id: string, input: { title: string; content: string }) =>
      request(`/documents/${id}/versions`, "POST", input),
  },
  spelling: {
    languages: async () => (await request<{ languages: string[] }>("/spelling/languages")).languages,
    /** Gives the positions of the misspelled words. */
    check: async (language: string, words: string[]) => (await request<{ wrong: number[] }>("/spelling/check", "POST", { language, words })).wrong,
    suggest: async (language: string, word: string) => (await request<{ suggestions: string[] }>("/spelling/suggest", "POST", { language, word })).suggestions,
  },
  ai: {
    proofread: async (text: string, language: string) => (await request<{ mistakes: Mistake[] }>("/ai/proofread", "POST", { text, language })).mistakes,
    generate: (prompt: string, context: string) =>
      request<{ text: string }>("/ai/generate", "POST", { prompt, context }),
    /** The codes of the languages this server can translate into. */
    translatable: async () => (await request<{ languages: string[] }>("/ai/translate/languages")).languages,
    translate: (texts: string[], language: string) => request<{ texts: string[] }>("/ai/translate", "POST", { texts, language }),
    transcribe: (wav: Blob, language: string) =>
      request<{ text: string }>(`/ai/transcribe?language=${encodeURIComponent(language)}`, "POST", wav),
  },
};

/** Login messages that need plainer words. */
const PLAINER: Record<string, string> = {
  "Invalid password": "Wrong password",
  "Invalid token": "This link has expired or was already used. Ask for a new one.",
  "Invalid code": "That code is not right. Check it and try again.",
  "Invalid backup code": "That code is not right. Check it and try again.",
  "Invalid two factor cookie": "Sign-in took too long or had too many wrong codes. Please sign in again.",
  "Too many attempts. Please request a new code.": "Sign-in took too long or had too many wrong codes. Please sign in again.",
  "Too many failed verification attempts. Your account is temporarily locked. Please try again later.": "Too many wrong codes. Try again in 15 minutes.",
};

/** In English. Show it with t(), so it follows the language. */
export const errorText = (error: unknown) => (error instanceof Error ? (PLAINER[error.message] ?? error.message) : "Something went wrong");
export const errorMessage = (error: unknown) => t(errorText(error));
