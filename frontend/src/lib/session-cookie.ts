import { cookies } from "next/headers";

/** Whether this browser has signed in, for choosing what to show first. Only the API checks that the session is real. */
export async function hasSessionCookie() {
  const jar = await cookies();
  return ["better-auth.session_token", "__Secure-better-auth.session_token"].some((name) => jar.has(name));
}
