import { eq } from "drizzle-orm";
import db from "../../database";
import { automationWebhookSecretTable } from "../../database/schema";
import { newSigningSecret } from "../../admin/webhooks/new-signing-secret";

/** Creates or replaces an automation's signing secret; returns it once. */
export async function rotateAutomationWebhookSecret(automationId: string) {
  const { secret, encrypted } = newSigningSecret();
  await db
    .insert(automationWebhookSecretTable)
    .values({ automationId, signingSecret: encrypted })
    .onConflictDoUpdate({
      target: automationWebhookSecretTable.automationId,
      set: { signingSecret: encrypted, createdAt: new Date() },
    });
  return secret;
}

/** The encrypted secret, or null until one is generated. */
export async function loadAutomationWebhookSecret(automationId: string) {
  const [row] = await db
    .select({ secret: automationWebhookSecretTable.signingSecret })
    .from(automationWebhookSecretTable)
    .where(eq(automationWebhookSecretTable.automationId, automationId));
  return row?.secret ?? null;
}
