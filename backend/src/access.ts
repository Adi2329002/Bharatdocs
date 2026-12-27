import { and, eq } from "drizzle-orm";
import { db } from "./db/index.js";
import { collaborators, documents, user } from "./db/schema.js";

export type Role = "owner" | "collaborator";

/** The document if this user may open it, otherwise null (also when it does not exist). */
export async function findAccessibleDocument(documentId: string, userId: string) {
  const [row] = await db
    .select({
      id: documents.id,
      title: documents.title,
      ownerId: documents.ownerId,
      ownerName: user.name,
      ownerEmail: user.email,
      initialContent: documents.initialContent,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
      collaboratorId: collaborators.userId,
    })
    .from(documents)
    .innerJoin(user, eq(user.id, documents.ownerId))
    .leftJoin(collaborators, and(eq(collaborators.documentId, documents.id), eq(collaborators.userId, userId)))
    .where(eq(documents.id, documentId));
  if (!row) return null;

  const { collaboratorId, ...document } = row;
  if (document.ownerId === userId) return { ...document, role: "owner" as Role };
  if (collaboratorId) return { ...document, role: "collaborator" as Role };
  return null;
}
