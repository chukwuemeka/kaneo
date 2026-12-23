import { client } from "@kaneo/libs";

import { HttpError } from "@/lib/http-error";

export type SortColumnInput = {
  by: "due_date" | "priority" | "created_at" | "custom_field" | "title";
  direction: "asc" | "desc";
  fieldId?: string;
};

async function sortColumn(columnId: string, input: SortColumnInput) {
  const response = await client.column[":id"].sort.$post({
    param: { id: columnId },
    json: input,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default sortColumn;
