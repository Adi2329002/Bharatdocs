import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins/two-factor";
import { db } from "./db/index.js";
import * as schema from "./db/schema.js";
import { canSendEmail, loginEmails, sendPasswordReset } from "./email.js";
import { env } from "./env.js";

const google = env.GOOGLE_CLIENT_ID &&
  env.GOOGLE_CLIENT_SECRET && { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };

const microsoft = env.MICROSOFT_CLIENT_ID &&
  env.MICROSOFT_CLIENT_SECRET && {
    clientId: env.MICROSOFT_CLIENT_ID,
    clientSecret: env.MICROSOFT_CLIENT_SECRET,
    tenantId: env.MICROSOFT_TENANT_ID,
    // Only the name and email. The default also asks for access to the Microsoft profile.
    disableDefaultScope: true,
    scope: ["openid", "profile", "email"],
    disableProfilePhoto: true,
  };

/** Which sign-in buttons to show, and whether passwords can be reset by email. */
export const signInProviders = { google: !!google, microsoft: !!microsoft, email: canSendEmail };

export const auth = betterAuth({
  appName: "BharatDocs",
  baseURL: env.APP_URL,
  basePath: "/api/auth",
  secret: env.AUTH_SECRET,
  trustedOrigins: [env.APP_URL],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    ...(canSendEmail && { sendResetPassword: async ({ user, url }) => sendPasswordReset(user.email, url) }),
  },
  socialProviders: { ...(google && { google }), ...(microsoft && { microsoft }) },
  account: {
    accountLinking: {
      // Signing in never joins an existing account just because the email is the same: neither our own sign-up nor
      // every Microsoft organization proves who owns an address. People connect accounts themselves while signed in.
      disableImplicitLinking: true,
      trustedProviders: ["google", "microsoft"],
    },
  },
  // Codes from an authenticator app, asked for after the password. Google and Microsoft do their own checks.
  plugins: [twoFactor(), loginEmails],
  telemetry: { enabled: false },
});

export type AuthUser = typeof auth.$Infer.Session.user;
