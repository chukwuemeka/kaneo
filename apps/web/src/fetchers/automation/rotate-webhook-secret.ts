import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function rotateWebhookSecret(id: string) {
  const response = await client.automation[":id"]["webhook-secret"].$post({
    param: { id },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export default rotateWebhookSecret;
