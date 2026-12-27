import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { twoFactor } from "better-auth/plugins/two-factor";
import { db } from "./db/index.js";
import * as schema from "./db/schema.js";
import { canSendEmail, loginEmails, sendAccountExists, sendConfirmation, sendPasswordReset } from "./email.js";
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
    // Microsoft does not say for every account whether the person owns the address.
    requireEmailVerification: canSendEmail,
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
    // Without a mail server nobody could confirm an address, so then it is not asked for.
    requireEmailVerification: canSendEmail,
    ...(canSendEmail && {
      sendResetPassword: async ({ user, url }) => sendPasswordReset(user.email, url),
      // The link arrived, so the address is theirs.
      onPasswordReset: async ({ user }) => void (await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, user.id))),
      // The page answers the same for new and known addresses, so only the owner of the address learns of it.
      onExistingUserSignUp: async ({ user }) => sendAccountExists(user.email),
    }),
  },
  ...(canSendEmail && {
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => sendConfirmation(user.email, url),
      sendOnSignUp: true,
      sendOnSignIn: true,
      expiresIn: 24 * 60 * 60,
      // Someone else may have signed up with this address. Opening the link must not bring its owner into that account.
      autoSignInAfterVerification: false,
    },
  }),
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
