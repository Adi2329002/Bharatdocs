import { SiteFrame } from "@/components/site/site-frame";
import { hasSessionCookie } from "@/lib/session-cookie";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteFrame isSignedIn={await hasSessionCookie()}>{children}</SiteFrame>;
}
