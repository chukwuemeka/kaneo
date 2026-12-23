import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

async function setColumnWatch(columnId: string, watching: boolean) {
  const route = client.column[":id"].watch;
  const response = watching
    ? await route.$put({ param: { id: columnId } })
    : await route.$delete({ param: { id: columnId } });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default setColumnWatch;
