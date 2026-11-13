import { asc, eq } from "drizzle-orm";
import db from "../../database";
import {
  taskChecklistItemTable,
  taskChecklistTable,
} from "../../database/schema";

export default async function getChecklists(taskId: string) {
  return db.query.taskChecklistTable.findMany({
    where: eq(taskChecklistTable.taskId, taskId),
    orderBy: [
      asc(taskChecklistTable.position),
      asc(taskChecklistTable.createdAt),
    ],
    with: {
      items: {
        orderBy: [
          asc(taskChecklistItemTable.position),
          asc(taskChecklistItemTable.createdAt),
        ],
      },
    },
  });
}
