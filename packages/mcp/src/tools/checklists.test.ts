import { describe, expect, it, vi } from "vite-plus/test";
import { registerTools } from "./register.js";

type Handler = (args: unknown) => Promise<{ isError?: boolean }>;

function setup() {
  const tools = new Map<string, Handler>();
  const client = { json: vi.fn(async () => []) };
  registerTools(
    {
      registerTool: (name: string, _config: unknown, handler: Handler) =>
        tools.set(name, handler),
    } as never,
    { client },
  );
  const call = (name: string, args: unknown) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`Tool ${name} is not registered`);
    return tool(args);
  };
  const last = () => {
    const [path, init] = client.json.mock.calls.at(-1) as unknown as [
      string,
      RequestInit,
    ];
    return {
      path,
      method: init.method,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
  };
  return { call, last, client };
}

describe("checklist tools", () => {
  it("reads a task's checklists", async () => {
    const { call, last } = setup();
    await call("get_task_checklists", { taskId: "t 1" });
    expect(last()).toEqual({
      path: "/api/checklist/task/t%201",
      method: "GET",
      body: undefined,
    });
  });

  it("creates, reorders and completes items", async () => {
    const { call, last } = setup();
    await call("create_task_checklist", { taskId: "t1", title: "QA" });
    expect(last()).toMatchObject({
      path: "/api/checklist/task/t1",
      method: "POST",
      body: { title: "QA" },
    });

    await call("reorder_checklist_items", {
      taskId: "t1",
      checklistId: "c1",
      itemIds: ["b", "a"],
    });
    expect(last()).toMatchObject({
      path: "/api/checklist/task/t1/c1/item-order",
      method: "PUT",
      body: { itemIds: ["b", "a"] },
    });

    await call("update_checklist_item", {
      taskId: "t1",
      checklistId: "c1",
      itemId: "i1",
      isCompleted: true,
    });
    expect(last()).toMatchObject({
      path: "/api/checklist/task/t1/c1/item/i1",
      method: "PATCH",
      body: { isCompleted: true },
    });
  });

  it("rejects an item update with nothing to change", async () => {
    const { call, client } = setup();
    const result = await call("update_checklist_item", {
      taskId: "t1",
      checklistId: "c1",
      itemId: "i1",
    });
    expect(result.isError).toBe(true);
    expect(client.json).not.toHaveBeenCalled();
  });
});
