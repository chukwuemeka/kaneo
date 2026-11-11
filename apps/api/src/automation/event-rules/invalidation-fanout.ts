import { randomUUID } from "node:crypto";
import type Redis from "ioredis";
import { getRedisPub, getRedisSub, isRedisConfigured } from "../../redis";

// Its own channel on the shared Redis connections: the WebSocket channels
// would deliver this to browsers. Messages only drop cached rules; they
// never start a run.
const CHANNEL = "kaneo:automation:changed";
const INSTANCE_ID = randomUUID();

export function parseInvalidation(data: string): string | null {
  try {
    const message = JSON.parse(data) as {
      projectId?: unknown;
      origin?: unknown;
    };
    if (message.origin === INSTANCE_ID) return null;
    return typeof message.projectId === "string" ? message.projectId : null;
  } catch {
    return null;
  }
}

/** Tells other instances to drop a project's cached rules. No-op without Redis. */
export async function fanOutInvalidation(projectId: string) {
  if (!isRedisConfigured()) return;
  await getRedisPub().publish(
    CHANNEL,
    JSON.stringify({ projectId, origin: INSTANCE_ID }),
  );
}

/** Drops cached rules when another instance changes them. No-op without Redis. */
export async function listenForInvalidations(
  invalidate: (projectId: string) => void,
) {
  if (!isRedisConfigured()) return;
  const sub = getRedisSub() as Redis;
  sub.on("message", (channel: string, data: string) => {
    if (channel !== CHANNEL) return;
    const projectId = parseInvalidation(data);
    if (projectId) invalidate(projectId);
  });
  await sub.subscribe(CHANNEL);
}
