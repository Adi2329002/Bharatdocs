import assert from "node:assert/strict";
import { createHmac, generateKeyPairSync, sign } from "node:crypto";
import { createServer, type Server as HttpServer } from "node:http";
import { type AddressInfo, createServer as createTcpServer, type Server as TcpServer } from "node:net";
import { after, before, test } from "node:test";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";

// Needs an empty, throwaway PostgreSQL database: TEST_DATABASE_URL=postgres://... npm test
const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to a throwaway PostgreSQL database");

const COLLAB_PORT = 4901;
let aiService: HttpServer;
let mailServer: TcpServer;
const emails: string[] = [];
let aiAnswer = "ठीक है";
let app: typeof import("../src/app.js").app;
let collab: typeof import("../src/collab.js");
let tokens: typeof import("../src/collab-token.js");
let database: typeof import("../src/db/index.js");

const run = Date.now();
const email = (name: string) => `${name}-${run}@example.com`;

async function call(path: string, cookie = "", method = "GET", body?: unknown) {
  const response = await app.request(`http://localhost:3000/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any, headers: response.headers };
}

const emailsTo = (name: string) => emails.filter((message) => message.includes(`To: ${email(name)}`));
const password = "correct horse battery";
const callbackURL = "/signin?confirmed=1&next=%2Fdocuments%2Fx";
const register = (name: string) => call("/auth/sign-up/email", "", "POST", { name, email: email(name), password, callbackURL });
const signInAs = (name: string, cookie = "") => call("/auth/sign-in/email", cookie, "POST", { email: email(name), password, callbackURL });

/** The link in the newest confirmation email to this person. */
async function confirmationLink(name: string, count = 1) {
  const links = () => emailsTo(name).flatMap((message) => message.match(/http:\S+\/api\/auth\/verify-email\S+/g) ?? []);
  await eventually(() => links().length >= count, "no confirmation email");
  return links().at(-1)!;
}

/** Signs up, opens the link in the email and signs in. Forgets those emails, so tests see only later ones. */
async function signUp(name: string) {
  assert.equal((await register(name)).status, 200);
  await app.request(await confirmationLink(name));
  const { status, headers } = await signInAs(name);
  assert.equal(status, 200);
  await eventually(() => emailsTo(name).length === 2, "no sign-in email");
  for (const message of emailsTo(name)) emails.splice(emails.indexOf(message), 1);
  return headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
}

function connect(documentId: string, token: string) {
  const document = new Y.Doc();
  return new Promise<{ document: Y.Doc; provider: HocuspocusProvider }>((resolve, reject) => {
    const provider: HocuspocusProvider = new HocuspocusProvider({
      url: `ws://127.0.0.1:${COLLAB_PORT}`,
      name: documentId,
      document,
      token,
      onSynced: () => resolve({ document, provider }),
      onAuthenticationFailed: () => {
        provider.destroy();
        reject(new Error("refused"));
      },
    });
  });
}

async function eventually(check: () => boolean | Promise<boolean>, message: string) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(message);
}

let owner: string, friend: string, stranger: string, documentId: string;

before(async () => {
  aiService = createServer((request, response) => {
    response.setHeader("Content-Type", "application/json");
    request.resume().on("end", () =>
      response.end(JSON.stringify(request.url === "/inference" ? { text: " नमस्ते " } : request.url === "/translate" ? { texts: ["নমস্কাৰ"] } : { message: { content: aiAnswer } })),
    );
  }).listen(0);
  // Just enough of a mail server to receive messages.
  mailServer = createTcpServer((socket) => {
    let message: string[] | undefined;
    let rest = "";
    socket.write("220 test\r\n");
    socket.on("data", (data) => {
      const lines = (rest + data).split("\r\n");
      rest = lines.pop()!;
      for (const line of lines) {
        if (message && line !== ".") message.push(line);
        else if (message) {
          emails.push(message.join("\n").replace(/=\n/g, "").replace(/=3D/g, "="));
          message = undefined;
          socket.write("250 ok\r\n");
        } else if (line === "DATA") {
          message = [];
          socket.write("354 go\r\n");
        } else socket.write(line === "QUIT" ? "221 bye\r\n" : "250 ok\r\n");
      }
    });
  }).listen(0);
  const aiUrl = `http://127.0.0.1:${(aiService.address() as AddressInfo).port}`;
  Object.assign(process.env, {
    DATABASE_URL: databaseUrl,
    AUTH_SECRET: "test-secret-test-secret-test-secret",
    COLLAB_PORT: String(COLLAB_PORT),
    OLLAMA_URL: aiUrl,
    WHISPER_URL: aiUrl,
    TRANSLATOR_URL: aiUrl,
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String((mailServer.address() as AddressInfo).port),
    EMAIL_FROM: "BharatDocs <no-reply@example.com>",
    CONTACT_EMAIL: email("us"),
    GOOGLE_CLIENT_ID: "google-id",
    GOOGLE_CLIENT_SECRET: "google-secret",
    MICROSOFT_CLIENT_ID: "microsoft-id",
    MICROSOFT_CLIENT_SECRET: "microsoft-secret",
  });
  database = await import("../src/db/index.js");
  ({ app } = await import("../src/app.js"));
  collab = await import("../src/collab.js");
  tokens = await import("../src/collab-token.js");
  await database.runMigrations();
  await collab.collabServer.listen();

  [owner, friend, stranger] = await Promise.all([signUp("owner"), signUp("friend"), signUp("stranger")]);
  const created = await call("/documents", owner, "POST", { title: "Report", initialContent: "{}" });
  assert.equal(created.status, 201);
  documentId = created.body.id;
});

after(async () => {
  await collab?.collabServer.destroy();
  await database?.pool.end();
  aiService?.close();
  mailServer?.close();
});

test("signed-out visitors get nothing", async () => {
  for (const [path, method] of [
    ["/documents", "GET"],
    [`/documents/${documentId}`, "GET"],
    [`/documents/${documentId}/versions`, "GET"],
    [`/documents/${documentId}/collab-token`, "GET"],
    ["/ai/generate", "POST"],
  ] as const) {
    assert.equal((await call(path, "", method, method === "POST" ? {} : undefined)).status, 401, path);
  }
});

test("wrong password is refused, right password signs in", async () => {
  const signIn = (password: string) => call("/auth/sign-in/email", "", "POST", { email: email("owner"), password });
  assert.equal((await signIn("wrong password")).status, 401);
  assert.equal((await signIn("correct horse battery")).status, 200);
});

test("an address has to be confirmed before signing in or being invited", async () => {
  const signedUp = await register("newcomer");
  assert.deepEqual([signedUp.status, signedUp.body.token, signedUp.headers.getSetCookie().length], [200, null, 0]);
  const invite = () => call(`/documents/${documentId}/collaborators`, owner, "POST", { email: email("newcomer") });
  assert.equal((await invite()).status, 400);

  await confirmationLink("newcomer");
  const early = await signInAs("newcomer");
  assert.deepEqual([early.status, early.body.message], [403, "Email not verified"]);
  const link = await confirmationLink("newcomer", 2);

  const forged = await app.request(link.replace(/token=[^&]+/, "token=x"));
  assert.match(forged.headers.get("location")!, /^\/signin\?confirmed=1&next=%2Fdocuments%2Fx&error=INVALID_TOKEN$/);
  assert.equal((await signInAs("newcomer")).status, 403);

  const opened = await app.request(link);
  assert.equal(opened.headers.get("location"), "/signin?confirmed=1&next=%2Fdocuments%2Fx");
  assert.equal(opened.headers.getSetCookie().length, 0, "opening the link signs nobody in");
  assert.equal((await signInAs("newcomer")).status, 200);
  assert.equal((await invite()).status, 201);

  // Signing up again looks the same from outside, and only the owner of the address is told.
  assert.equal((await register("newcomer")).body.token, null);
  await eventually(() => emailsTo("newcomer").some((message) => message.includes("already has one")), "the owner was not told");
});

test("a password reset confirms the address too", async () => {
  await register("squatted");
  await call("/auth/request-password-reset", "", "POST", { email: email("squatted"), redirectTo: "/reset-password" });
  const find = () => emailsTo("squatted").flatMap((message) => message.match(/http:\S+\/api\/auth\/reset-password\/\S+/g) ?? [])[0];
  await eventually(() => !!find(), "no email");
  const token = new URL((await app.request(find()!)).headers.get("location")!, "http://localhost:3000").searchParams.get("token");
  assert.equal((await call("/auth/reset-password", "", "POST", { token, newPassword: "the real owner's" })).status, 200);
  assert.equal((await signInAs("squatted")).status, 401);
  assert.equal((await call("/auth/sign-in/email", "", "POST", { email: email("squatted"), password: "the real owner's" })).status, 200);
});

test("a Microsoft account whose address is not vouched for has to confirm it", async () => {
  const start = () => call("/auth/sign-in/social", "", "POST", { provider: "microsoft", callbackURL: "/", errorCallbackURL: "/signin" });
  const claims = { sub: `vague-${run}`, oid: `vague-${run}`, name: "Vague", email: email("vague") };
  const refused = await comeBackFrom("microsoft", await start(), "", claims);
  assert.match(refused.location, /^\/signin\?error=email_not_verified/);
  await app.request(await confirmationLink("vague"));
  assert.equal((await comeBackFrom("microsoft", await start(), "", claims)).location, "/");
});

test("strangers cannot read, rename, delete, snapshot or join a document", async () => {
  const path = `/documents/${documentId}`;
  assert.equal((await call(path, stranger)).status, 404);
  assert.equal((await call(path, stranger, "PATCH", { title: "Hacked" })).status, 404);
  assert.equal((await call(path, stranger, "DELETE")).status, 404);
  assert.equal((await call(`${path}/versions`, stranger)).status, 404);
  assert.equal((await call(`${path}/versions`, stranger, "POST", { title: "x", content: "x" })).status, 404);
  assert.equal((await call(`${path}/collab-token`, stranger)).status, 404);
  assert.equal((await call(`${path}/collaborators`, stranger, "POST", { email: email("stranger") })).status, 404);
  assert.equal((await call(path, owner)).body.title, "Report");
});

test("an invited collaborator can edit but not delete or invite", async () => {
  const path = `/documents/${documentId}`;
  assert.equal((await call(`${path}/collaborators`, owner, "POST", { email: "nobody@example.com" })).status, 404);
  assert.equal((await call(`${path}/collaborators`, owner, "POST", { email: email("friend").toUpperCase() })).status, 201);
  assert.equal((await call(path, friend)).body.role, "collaborator");
  assert.equal((await call(path, friend, "PATCH", { title: "Shared report" })).status, 200);
  assert.equal((await call(path, friend, "DELETE")).status, 403);
  assert.equal((await call(`${path}/collaborators`, friend, "POST", { email: email("stranger") })).status, 403);

  const list = (await call("/documents", friend)).body;
  assert.deepEqual([list.owned.length, list.shared.map((d: any) => d.title)], [0, ["Shared report"]]);
  assert.deepEqual((await call("/documents", stranger)).body, { owned: [], shared: [] });
});

test("versions can be saved and read back, but not through another document", async () => {
  const path = `/documents/${documentId}/versions`;
  assert.equal((await call(path, owner, "POST", { title: "v1", content: "<p>one</p>" })).status, 201);
  const [version] = (await call(path, friend)).body;
  assert.equal((await call(`${path}/${version.id}`, friend)).body.content, "<p>one</p>");
  const other = (await call("/documents", stranger, "POST", { title: "Mine" })).body.id;
  assert.equal((await call(`/documents/${other}/versions/${version.id}`, stranger)).status, 404);
});

test("invalid input is a 400 or 404, not a crash", async () => {
  assert.equal((await call("/documents", owner, "POST", { title: "" })).status, 400);
  assert.equal((await call("/documents/not-an-id", owner)).status, 404);
});

test("live edits reach the other person and survive a reload", async () => {
  const token = async (cookie: string) => (await call(`/documents/${documentId}/collab-token`, cookie)).body.token;
  const a = await connect(documentId, await token(owner));
  const b = await connect(documentId, await token(friend));
  a.document.getText("t").insert(0, "नमस्ते");
  await eventually(() => b.document.getText("t").toString() === "नमस्ते", "edit did not reach the other person");
  a.provider.destroy();
  b.provider.destroy();
  await eventually(() => collab.collabServer.hocuspocus.getDocumentsCount() === 0, "document was not unloaded");

  const c = await connect(documentId, await token(owner));
  assert.equal(c.document.getText("t").toString(), "नमस्ते");
  c.provider.destroy();
});

test("live editing refuses forged, expired and mismatched tokens", async () => {
  const mine = (await call("/documents", stranger, "POST", { title: "Mine" })).body.id;
  const strangerId = (await call(`/documents/${mine}`, stranger)).body.ownerId;
  const valid = tokens.createCollabToken(strangerId, mine);
  await assert.rejects(connect(documentId, valid), /refused/);
  await assert.rejects(connect(mine, `${valid.slice(0, -3)}AAA`), /refused/);
  await assert.rejects(connect(mine, tokens.createCollabToken(strangerId, mine, Date.now() - 120_000)), /refused/);
  await assert.rejects(connect(documentId, tokens.createCollabToken(strangerId, documentId)), /refused/);
});

test("AI routes return model output and limit each user", async () => {
  assert.equal((await call("/ai/generate", owner, "POST", { prompt: "Hi" })).body.text, "ठीक है");
  // IndicTrans2 for most languages, Ollama for those it does not know.
  const translate = (texts: string[], language: string) => call("/ai/translate", owner, "POST", { texts, language });
  assert.deepEqual((await translate(["Hello"], "as")).body, { texts: ["নমস্কাৰ"] });
  assert.deepEqual((await translate(["OK", "Fine"], "si")).body, { texts: ["ठीक है", "ठीक है"] });
  assert.equal((await translate(["Hello"], "toString")).status, 400);
  assert.equal((await translate(["x".repeat(6_000), "x".repeat(6_000)], "as")).status, 400);
  assert.equal((await call("/ai/translate/languages", owner)).body.languages.length, 16);
  const spoken = await app.request("http://localhost:3000/api/ai/transcribe?language=hi", {
    method: "POST",
    headers: { Cookie: owner },
    body: new Uint8Array([1, 2, 3]),
  });
  assert.deepEqual(await spoken.json(), { text: "नमस्ते" });
  const statuses = await Promise.all(
    Array.from({ length: 25 }, async () => (await call("/ai/generate", friend, "POST", { prompt: "Hi" })).status),
  );
  assert.equal(statuses.filter((status) => status === 429).length, 5);
});

/** Plays the part of Google and Microsoft: takes a sign-in address through to our callback. */
async function comeBackFrom(provider: "google" | "microsoft", start: Awaited<ReturnType<typeof call>>, cookie: string, claims: object) {
  assert.equal(start.status, 200);
  const url = new URL(start.body.url);
  assert.equal(url.searchParams.get("redirect_uri"), `http://localhost:3000/api/auth/callback/${provider}`);

  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const issuer = provider === "google" ? { iss: "https://accounts.google.com" } : { iss: "https://login.microsoftonline.com/some-tenant/v2.0", tid: "some-tenant" };
  const unsigned = `${encode({ alg: "RS256", kid: "k1" })}.${encode({
    ...issuer, aud: `${provider}-id`, iat: now, exp: now + 600, nonce: url.searchParams.get("nonce") ?? undefined, ...claims,
  })}`;
  const idToken = `${unsigned}.${sign("sha256", Buffer.from(unsigned), privateKey).toString("base64url")}`;

  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const address = String(input instanceof Request ? input.url : input);
    if (/token$/.test(address)) return Response.json({ access_token: "a", id_token: idToken, token_type: "Bearer", expires_in: 600 });
    if (/certs$|keys$/.test(address)) return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" }] });
    throw new Error(`Unexpected request to ${address}`);
  }) as typeof fetch;
  try {
    const cookies = [cookie, ...start.headers.getSetCookie().map((c) => c.split(";")[0])].filter(Boolean).join("; ");
    const response = await app.request(
      `http://localhost:3000/api/auth/callback/${provider}?code=c&state=${encodeURIComponent(url.searchParams.get("state")!)}`,
      { headers: { Cookie: cookies } },
    );
    assert.equal(response.status, 302);
    return {
      location: response.headers.get("location")!,
      cookie: response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "),
    };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test("Google and Microsoft sign-in create accounts but never take over an existing one", async () => {
  assert.deepEqual((await call("/sign-in-providers")).body, { google: true, microsoft: true, email: true, contact: true });
  const paths = { callbackURL: "/", errorCallbackURL: "/signin" };
  const signIn = (provider: string) => call("/auth/sign-in/social", "", "POST", { provider, ...paths });
  const me = async (cookie: string) => (await call("/auth/get-session", cookie)).body?.user;

  for (const provider of ["google", "microsoft"] as const) {
    const claims = { sub: `new-${run}`, oid: `new-${run}`, name: "New", email: email(`new-${provider}`), email_verified: true };
    const first = await comeBackFrom(provider, await signIn(provider), "", claims);
    assert.equal(first.location, "/");
    const again = await comeBackFrom(provider, await signIn(provider), "", claims);
    assert.equal((await me(first.cookie)).email, claims.email);
    assert.equal((await me(again.cookie)).id, (await me(first.cookie)).id);

    // The same email as a password account: refused until its owner connects it.
    const same = { sub: `owner-${run}`, oid: `owner-${run}`, name: "Owner", email: email("owner"), email_verified: provider === "google" };
    const refused = await comeBackFrom(provider, await signIn(provider), "", same);
    assert.match(refused.location, /error=account_not_linked/);
    assert.equal(await me(refused.cookie), undefined);

    const link = () => call("/auth/link-social", owner, "POST", { provider, ...paths });
    const other = await comeBackFrom(provider, await link(), owner, { ...same, sub: "x", oid: "x", email: email("someone-else") });
    assert.match(other.location, /error=/);
    const linked = await comeBackFrom(provider, await link(), owner, same);
    assert.equal(linked.location, "/");
    const joined = await comeBackFrom(provider, await signIn(provider), "", same);
    assert.equal((await me(joined.cookie)).id, (await me(owner)).id);
  }
});

/** What an authenticator app shows now, from the address in the QR code (RFC 6238). */
function authenticatorCode(address: string) {
  const bits = Array.from(new URL(address).searchParams.get("secret")!, (letter) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(letter).toString(2).padStart(5, "0"),
  ).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(step).digest();
  return String((hash.readUInt32BE(hash[19]! & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

test("two-factor login asks for a code after the password", async () => {
  const cookies = (headers: Headers) => headers.getSetCookie().filter((c) => !/max-age=0/i.test(c)).map((c) => c.split(";")[0]).join("; ");
  const signIn = (cookie = "") => call("/auth/sign-in/email", cookie, "POST", { email: email("careful"), password });
  let session = await signUp("careful");

  assert.notEqual((await call("/auth/two-factor/enable", session, "POST", { password: "wrong" })).status, 200);
  const { body: setup } = await call("/auth/two-factor/enable", session, "POST", { password });
  assert.match(setup.totpURI, /^otpauth:\/\/totp\/BharatDocs/);
  // Not on until the app has shown a correct code, so nobody locks themselves out half way.
  assert.equal((await signIn()).body.twoFactorRedirect, undefined);
  const turnedOn = await call("/auth/two-factor/verify-totp", session, "POST", { code: authenticatorCode(setup.totpURI) });
  assert.equal(turnedOn.status, 200);
  session = cookies(turnedOn.headers);
  assert.equal((await call("/auth/get-session", session)).body.user.twoFactorEnabled, true);

  const half = await signIn();
  assert.equal(half.body.twoFactorRedirect, true);
  assert.equal((await call("/documents", cookies(half.headers))).status, 401);
  const wrong = authenticatorCode(setup.totpURI) === "000000" ? "111111" : "000000";
  assert.equal((await call("/auth/two-factor/verify-totp", cookies(half.headers), "POST", { code: wrong })).status, 401);
  const done = await call("/auth/two-factor/verify-totp", cookies(half.headers), "POST", { code: authenticatorCode(setup.totpURI), trustDevice: true });
  assert.equal((await call("/documents", cookies(done.headers))).status, 200);
  assert.equal((await signIn(cookies(done.headers))).body.twoFactorRedirect, undefined, "a trusted device is not asked again");

  const useBackupCode = async () => call("/auth/two-factor/verify-backup-code", cookies((await signIn()).headers), "POST", { code: setup.backupCodes[0] });
  assert.equal((await useBackupCode()).status, 200);
  assert.notEqual((await useBackupCode()).status, 200, "a backup code works once");

  assert.notEqual((await call("/auth/two-factor/disable", session, "POST", { password: "wrong" })).status, 200);
  assert.equal((await call("/auth/two-factor/disable", session, "POST", { password })).status, 200);
  assert.equal((await signIn()).body.twoFactorRedirect, undefined);
});

test("each finished sign-in sends one email, without text the visitor chose", async () => {
  // The two-factor test above finished 5 sign-ins of its own. Half-finished ones and turning it on send nothing.
  await eventually(() => emailsTo("careful").length >= 5, "the emails did not arrive");
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(emailsTo("careful").length, 5);

  await signUp("notified");
  await app.request("http://localhost:3000/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", "X-Forwarded-For": "203.0.113.7", "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/140 visit evil.example" },
    body: JSON.stringify({ email: email("notified"), password: "correct horse battery" }),
  });
  await eventually(() => emailsTo("notified").length === 1, "no email");
  assert.match(emailsTo("notified")[0]!, /Chrome on Windows[^]*203\.0\.113\.7/);
  assert.doesNotMatch(emailsTo("notified")[0]!, /evil/);
});

test("a forgotten password can be replaced once, which signs out every device", async () => {
  const session = await signUp("forgetful");
  assert.equal((await call("/auth/request-password-reset", "", "POST", { email: email("nobody"), redirectTo: "/reset-password" })).status, 200);
  assert.equal((await call("/auth/request-password-reset", "", "POST", { email: email("forgetful"), redirectTo: "/reset-password" })).status, 200);
  await eventually(() => emailsTo("forgetful").length === 1, "no email");
  assert.equal(emailsTo("nobody").length, 0);
  const link = emailsTo("forgetful")[0]!.match(/http:\S+\/api\/auth\/reset-password\/\S+/)![0];
  const location = (await app.request(link)).headers.get("location")!;
  const token = new URL(location, "http://localhost:3000").searchParams.get("token");
  const reset = () => call("/auth/reset-password", "", "POST", { token, newPassword: "a brand new password" });
  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  assert.equal((await call("/documents", session)).status, 401);
  assert.equal((await call("/auth/sign-in/email", "", "POST", { email: email("forgetful"), password: "a brand new password" })).status, 200);
});

test("visitors can write to us, a few times", async () => {
  const send = (change: object = {}, address = "203.0.113.9") =>
    app.request("http://localhost:3000/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": address },
      body: JSON.stringify({ name: "Asha", email: "asha@example.com", message: "Hello there", ...change }),
    });
  for (const bad of [{ email: "nope" }, { message: " " }, { name: "a\r\nBcc: x@example.com" }, { message: "x".repeat(5_001) }]) assert.equal((await send(bad)).status, 400);
  assert.equal((await send({ website: "http://spam.example" })).status, 200);
  assert.equal(emailsTo("us").length, 0, "robots are ignored");
  assert.equal((await send()).status, 200);
  await eventually(() => emailsTo("us").length === 1, "no email");
  assert.match(emailsTo("us")[0]!, /Reply-To: Asha <asha@example.com>[^]*Hello there/);
  await send();
  await send();
  assert.equal((await send()).status, 429);
  assert.equal((await send({}, "203.0.113.10")).status, 200);
});

test("spelling takes only plain words", async () => {
  assert.equal((await call("/spelling/check", "", "POST", { language: "en", words: ["a"] })).status, 401);
  for (const word of ["*add", "two words", "a\nb", "^x", ""]) {
    assert.equal((await call("/spelling/check", owner, "POST", { language: "en", words: [word] })).status, 400, word);
  }
  assert.equal((await call("/spelling/check", owner, "POST", { language: "../en", words: ["word"] })).status, 404);
});

test("proofreading keeps only mistakes that are really in the text", async () => {
  aiAnswer = JSON.stringify({ mistakes: [{ wrong: "goed", right: "went", why: "past tense" }, { wrong: "invented", right: "x", why: "" }, { wrong: "I", right: "I", why: "" }] });
  const { body } = await call("/ai/proofread", stranger, "POST", { text: "I goed home", language: "English" });
  assert.deepEqual(body.mistakes, [{ wrong: "goed", right: "went", why: "past tense" }]);
  aiAnswer = "not JSON";
  assert.equal((await call("/ai/proofread", stranger, "POST", { text: "I goed home", language: "English" })).status, 502);
});

test("deleting a document removes it for everyone", async () => {
  assert.equal((await call(`/documents/${documentId}`, owner, "DELETE")).status, 200);
  assert.equal((await call(`/documents/${documentId}`, friend)).status, 404);
  assert.deepEqual((await call("/documents", friend)).body.shared, []);
});
