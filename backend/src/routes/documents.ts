import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { findAccessibleDocument } from "../access.js";
import { disconnectDocument } from "../collab.js";
import { createCollabToken } from "../collab-token.js";
import { db } from "../db/index.js";
import { collaborators, documents, user, versions } from "../db/schema.js";
import { canSendEmail } from "../email.js";
import { env } from "../env.js";
import { HttpError, parseBody, type AppEnv } from "../http.js";

const title = z.string().trim().min(1).max(300);
const uuid = z.uuid();

async function requireDocument(id: string, userId: string, ownerOnly = false) {
  const document = uuid.safeParse(id).success ? await findAccessibleDocument(id, userId) : null;
  // Same answer for "missing" and "not yours", so IDs cannot be probed.
  if (!document) throw new HttpError(404, "Document not found");
  if (ownerOnly && document.role !== "owner") throw new HttpError(403, "Only the owner can do this");
  return document;
}

const summary = {
  id: documents.id,
  title: documents.title,
  ownerEmail: user.email,
  createdAt: documents.createdAt,
  updatedAt: documents.updatedAt,
};

export const documentRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const { id: userId } = c.get("user");
    const [owned, shared] = await Promise.all([
      db
        .select(summary)
        .from(documents)
        .innerJoin(user, eq(user.id, documents.ownerId))
        .where(eq(documents.ownerId, userId))
        .orderBy(desc(documents.updatedAt)),
      db
        .select(summary)
        .from(collaborators)
        .innerJoin(documents, eq(documents.id, collaborators.documentId))
        .innerJoin(user, eq(user.id, documents.ownerId))
        .where(eq(collaborators.userId, userId))
        .orderBy(desc(documents.updatedAt)),
    ]);
    return c.json({ owned, shared });
  })

  .post("/", async (c) => {
    const body = await parseBody(c, z.object({ title, initialContent: z.string().optional() }));
    const [created] = await db
      .insert(documents)
      .values({ ...body, ownerId: c.get("user").id })
      .returning({ id: documents.id });
    return c.json(created, 201);
  })

  .get("/:id", async (c) => c.json(await requireDocument(c.req.param("id"), c.get("user").id)))

  .patch("/:id", async (c) => {
    const document = await requireDocument(c.req.param("id"), c.get("user").id);
    const body = await parseBody(c, z.object({ title }));
    await db.update(documents).set(body).where(eq(documents.id, document.id));
    return c.json({ ok: true });
  })

  .delete("/:id", async (c) => {
    const document = await requireDocument(c.req.param("id"), c.get("user").id, true);
    await db.delete(documents).where(eq(documents.id, document.id));
    disconnectDocument(document.id);
    return c.json({ ok: true });
  })

  .post("/:id/collaborators", async (c) => {
    const document = await requireDocument(c.req.param("id"), c.get("user").id, true);
    const { email } = await parseBody(c, z.object({ email: z.string().trim().toLowerCase().pipe(z.email()) }));
    const [invitee] = await db.select({ id: user.id, emailVerified: user.emailVerified }).from(user).where(eq(user.email, email));
    if (!invitee) throw new HttpError(404, "No BharatDocs account uses this email. Ask them to sign up first.");
    if (invitee.id === document.ownerId) throw new HttpError(400, "You already own this document");
    // Otherwise someone could sign up with another person's address and receive documents meant for them.
    if (canSendEmail && !invitee.emailVerified) throw new HttpError(400, "This person has not confirmed their email address yet. Ask them to sign in; they will get a link.");
    await db.insert(collaborators).values({ documentId: document.id, userId: invitee.id }).onConflictDoNothing();
    return c.json({ ok: true }, 201);
  })

  .get("/:id/versions", async (c) => {
    const document = await requireDocument(c.req.param("id"), c.get("user").id);
    return c.json(
      await db
        .select({
          id: versions.id,
          title: versions.title,
          createdAt: versions.createdAt,
          authorName: user.name,
        })
        .from(versions)
        .leftJoin(user, eq(user.id, versions.authorId))
        .where(eq(versions.documentId, document.id))
        .orderBy(desc(versions.createdAt)),
    );
  })

  .get("/:id/versions/:versionId", async (c) => {
    const document = await requireDocument(c.req.param("id"), c.get("user").id);
    const versionId = uuid.safeParse(c.req.param("versionId"));
    const [version] = versionId.success
      ? await db
          .select({ id: versions.id, title: versions.title, content: versions.content })
          .from(versions)
          .where(and(eq(versions.id, versionId.data), eq(versions.documentId, document.id)))
      : [];
    if (!version) throw new HttpError(404, "Version not found");
    return c.json(version);
  })

  .post("/:id/versions", async (c) => {
    const { id: authorId } = c.get("user");
    const document = await requireDocument(c.req.param("id"), authorId);
    const body = await parseBody(c, z.object({ title, content: z.string() }));
    await db.insert(versions).values({ ...body, documentId: document.id, authorId });
    return c.json({ ok: true }, 201);
  })

  .get("/:id/collab-token", async (c) => {
    const { id: userId } = c.get("user");
    const document = await requireDocument(c.req.param("id"), userId);
    return c.json({ token: createCollabToken(userId, document.id), url: env.COLLAB_PUBLIC_URL });
  });
