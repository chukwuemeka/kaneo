import { and, eq, inArray } from "drizzle-orm";
import db from "../../../database";
import { workspaceUserTable } from "../../../database/schema";
import {
  type RecipientSources,
  type Recipients,
  recipientCandidates,
} from "./recipient-candidates";

/**
 * The rule's recipients who are members of its workspace. There are no
 * free-form addresses; project access is checked again at delivery.
 */
export async function memberRecipients(
  recipients: Recipients,
  sources: RecipientSources,
  workspaceId: string,
): Promise<string[]> {
  const candidates = recipientCandidates(recipients, sources);
  if (candidates.length === 0) return [];
  const rows = await db
    .select({ userId: workspaceUserTable.userId })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        inArray(workspaceUserTable.userId, candidates),
      ),
    );
  return rows.map((row) => row.userId);
}
