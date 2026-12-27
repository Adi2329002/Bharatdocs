export interface User {
  id: string;
  name: string;
  email: string;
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
    signIn: (input: { email: string; password: string }) => request("/auth/sign-in/email", "POST", input),
    signUp: (input: { name: string; email: string; password: string }) =>
      request("/auth/sign-up/email", "POST", input),
    signOut: () => request("/auth/sign-out", "POST", {}),
  },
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
  ai: {
    generate: (prompt: string, context: string) =>
      request<{ text: string }>("/ai/generate", "POST", { prompt, context }),
    translate: (text: string, language: string) =>
      request<{ text: string }>("/ai/translate", "POST", { text, language }),
    transcribe: (wav: Blob, language: string) =>
      request<{ text: string }>(`/ai/transcribe?language=${encodeURIComponent(language)}`, "POST", wav),
  },
};

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";
