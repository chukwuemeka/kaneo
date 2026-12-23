import { and, eq } from "drizzle-orm";
import db from "../../database";
import { columnWatchTable } from "../../database/schema";

/** Starts or stops the user watching a list. Both directions are idempotent. */
async function setColumnWatch(
  columnId: string,
  userId: string,
  watching: boolean,
) {
  if (watching) {
    await db
      .insert(columnWatchTable)
      .values({ columnId, userId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(columnWatchTable)
      .where(
        and(
          eq(columnWatchTable.columnId, columnId),
          eq(columnWatchTable.userId, userId),
        ),
      );
  }
  return { watching };
}

export default setColumnWatch;
