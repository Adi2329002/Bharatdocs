import type { Metadata } from "next";
import { Landing } from "@/components/site/landing";
import { hasSessionCookie } from "@/lib/session-cookie";

// The same page as "/", which shows their documents to people who are signed in.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Page() {
  return <Landing isSignedIn={await hasSessionCookie()} />;
}
