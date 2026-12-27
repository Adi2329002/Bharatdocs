import { Dashboard } from "@/components/dashboard";
import { Landing } from "@/components/site/landing";
import { SiteFrame } from "@/components/site/site-frame";
import { hasSessionCookie } from "@/lib/session-cookie";

/** Their documents for people who are signed in, and an introduction for everyone else. */
export default async function Page() {
  if (await hasSessionCookie()) return <Dashboard />;
  return (
    <SiteFrame isSignedIn={false}>
      <Landing isSignedIn={false} />
    </SiteFrame>
  );
}
