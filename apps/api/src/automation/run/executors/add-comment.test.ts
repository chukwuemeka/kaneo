import { describe, expect, it, vi } from "vite-plus/test";
import { addComment } from "./add-comment";
import { executorContext } from "./test-context";

const { createComment } = vi.hoisted(() => ({ createComment: vi.fn() }));
vi.mock("../../../comment/controllers/create-comment", () => ({
  default: createComment,
}));

describe("addComment", () => {
  it("posts the rendered comment as the acting member", async () => {
    await addComment.execute(
      { type: "add_comment", template: "Closed by {{actor.name}}" },
      executorContext(),
    );
    expect(createComment).toHaveBeenCalledWith(
      "task-1",
      "user-1",
      "Closed by Ada",
    );
  });
});
