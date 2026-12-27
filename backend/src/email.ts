import { createAuthMiddleware } from "better-auth/api";
import type { BetterAuthPlugin } from "better-auth";
import { createTransport } from "nodemailer";
import { env } from "./env.js";

/** Emails go through any SMTP server. Without one, nothing is sent and "Forgot your password?" is hidden. */
const transport = env.SMTP_HOST
  ? createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      // Never send the SMTP password over an unencrypted connection.
      requireTLS: !!env.SMTP_USER,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    })
  : undefined;

export const canSendEmail = !!transport;

/** Does not wait, so a slow or broken mail server never holds up signing in. */
function send(to: string, subject: string, lines: string[]) {
  transport
    ?.sendMail({ from: env.EMAIL_FROM ?? env.SMTP_USER, to, subject, text: `${lines.join("\n\n")}\n\nBharatDocs\n${env.APP_URL}\n` })
    .catch((error) => console.error(`Could not send the email "${subject}":`, error));
}

export function sendPasswordReset(to: string, link: string) {
  send(to, "Reset your BharatDocs password", [
    "Open this link to choose a new password. It works for one hour:",
    link,
    "If you did not ask for this, you can ignore this email. Your password stays the same.",
  ]);
}

export function sendConfirmation(to: string, link: string) {
  send(to, "Confirm your email address for BharatDocs", [
    "Open this link to confirm that this is your address. It works for 24 hours:",
    link,
    "If you did not create a BharatDocs account, do not open the link and ignore this email.",
  ]);
}

export function sendAccountExists(to: string) {
  send(to, "You already have a BharatDocs account", [
    "Someone tried to create a BharatDocs account with this address, but it already has one.",
    `If this was you, sign in instead:\n${env.APP_URL}/signin`,
    `If you do not know the password, choose a new one:\n${env.APP_URL}/forgot-password`,
    "If it was not you, you can ignore this email.",
  ]);
}

export const canReceiveMessages = canSendEmail && !!env.CONTACT_EMAIL;

/** Waits, unlike the others: the visitor has to know whether the message really left. */
export async function sendContactMessage({ name, email, message }: { name: string; email: string; message: string }) {
  await transport!.sendMail({
    from: env.EMAIL_FROM ?? env.SMTP_USER,
    to: env.CONTACT_EMAIL,
    replyTo: { name, address: email },
    subject: "Message from the BharatDocs contact page",
    text: `From: ${name} <${email}>\n(The address is as typed, and not checked.)\n\n${message}\n`,
  });
}

/** Only names from these lists, because visitors can put any text in the browser details they send. */
function describeDevice(userAgent = "") {
  const find = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(userAgent))?.[1];
  const browser = find([[/Edg/, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = find([[/Android/, "Android"], [/iPhone|iPad/, "iPhone or iPad"], [/Windows/, "Windows"], [/Mac OS/, "Mac"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"]]);
  return `${browser ?? "Unknown browser"} on ${system ?? "an unknown device"}`;
}

/** Emails people after each sign-in. List it after twoFactor(), which first withdraws sign-ins that still need a code. */
export const loginEmails = {
  id: "login-emails",
  hooks: {
    after: [
      {
        matcher: ({ path = "" }) =>
          ["/sign-in/email", "/two-factor/verify-totp", "/two-factor/verify-backup-code"].includes(path) || path.startsWith("/callback/"),
        handler: createAuthMiddleware(async (ctx) => {
          const signedIn = ctx.context.newSession;
          // Turning two-factor login on also checks a code, but by someone who is signed in already.
          if (!signedIn || (ctx.path.startsWith("/two-factor/") && ctx.context.session)) return;
          const time = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
          send(signedIn.user.email, "New sign-in to your BharatDocs account", [
            "Someone just signed in to your account:",
            `Time: ${time} (India)\nDevice: ${describeDevice(signedIn.session.userAgent ?? "")}\nIP address: ${signedIn.session.ipAddress || "unknown"}`,
            "If this was you, there is nothing to do.",
            `If it was not you, choose a new password now. This also signs out every device:\n${env.APP_URL}/forgot-password`,
          ]);
        }),
      },
    ],
  },
} satisfies BetterAuthPlugin;
