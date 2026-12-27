import { Server } from "@hocuspocus/server";
import { eq } from "drizzle-orm";
import * as Y from "yjs";
import { findAccessibleDocument } from "./access.js";
import { verifyCollabToken } from "./collab-token.js";
import { db } from "./db/index.js";
import { documents } from "./db/schema.js";
import { env } from "./env.js";

/** Live editing: merges everyone's changes and saves the result to PostgreSQL. */
export const collabServer = new Server({
  name: "bharatdocs",
  port: env.COLLAB_PORT,
  quiet: true,
  stopOnSignals: false,
  debounce: 2_000,
  maxDebounce: 10_000,

  async onAuthenticate({ token, documentName }) {
    const claims = verifyCollabToken(token);
    if (!claims || claims.documentId !== documentName) throw new Error("Not allowed");
    // Checked again so that access removed after the token was issued takes effect.
    if (!(await findAccessibleDocument(documentName, claims.userId))) throw new Error("Not allowed");
    return { userId: claims.userId };
  },

  async onLoadDocument({ document, documentName }) {
    const [row] = await db
      .select({ content: documents.content })
      .from(documents)
      .where(eq(documents.id, documentName));
    if (row?.content) Y.applyUpdate(document, row.content);
  },

  async onStoreDocument({ document, documentName }) {
    await db
      .update(documents)
      .set({ content: Y.encodeStateAsUpdate(document) })
      .where(eq(documents.id, documentName));
  },
});

export const disconnectDocument = (documentId: string) => collabServer.hocuspocus.closeConnections(documentId);
