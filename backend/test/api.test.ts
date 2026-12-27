import assert from "node:assert/strict";
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";

// Needs an empty, throwaway PostgreSQL database: TEST_DATABASE_URL=postgres://... npm test
const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to a throwaway PostgreSQL database");

const COLLAB_PORT = 4901;
let aiService: HttpServer;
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

async function signUp(name: string) {
  const { status, headers } = await call("/auth/sign-up/email", "", "POST", {
    name,
    email: email(name),
    password: "correct horse battery",
  });
  assert.equal(status, 200);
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
      response.end(JSON.stringify(request.url === "/inference" ? { text: " नमस्ते " } : { message: { content: "ठीक है" } })),
    );
  }).listen(0);
  const aiUrl = `http://127.0.0.1:${(aiService.address() as AddressInfo).port}`;
  Object.assign(process.env, {
    DATABASE_URL: databaseUrl,
    AUTH_SECRET: "test-secret-test-secret-test-secret",
    COLLAB_PORT: String(COLLAB_PORT),
    OLLAMA_URL: aiUrl,
    WHISPER_URL: aiUrl,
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
  assert.equal((await call("/ai/translate", owner, "POST", { text: "OK", language: "Hindi" })).body.text, "ठीक है");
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

test("deleting a document removes it for everyone", async () => {
  assert.equal((await call(`/documents/${documentId}`, owner, "DELETE")).status, 200);
  assert.equal((await call(`/documents/${documentId}`, friend)).status, 404);
  assert.deepEqual((await call("/documents", friend)).body.shared, []);
});
