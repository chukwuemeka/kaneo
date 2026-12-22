import { QueryClient } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vite-plus/test";
import { refreshBoardAttachmentCount } from "./refresh-board-attachment-count";

const getTask = vi.hoisted(() => vi.fn());
vi.mock("@/fetchers/task/get-task", () => ({ default: getTask }));

const task = (id: string, attachmentCount: number) => ({
  id,
  title: id,
  projectId: "p",
  status: "to-do",
  position: 0,
  attachmentCount,
});
const board = () => ({
  id: "p",
  columns: [{ id: "c", slug: "to-do", tasks: [task("t1", 0), task("t2", 5)] }],
  plannedTasks: [],
  archivedTasks: [],
});

beforeEach(() => getTask.mockReset());

it("patches only the attachment count of the task on the cached board", async () => {
  const client = new QueryClient();
  client.setQueryData(["tasks", "p"], board());
  getTask.mockResolvedValue({ ...task("t1", 3), title: "ignored" });

  await refreshBoardAttachmentCount(client, "t1");

  expect(getTask).toHaveBeenCalledWith("t1", "board");
  const data = client.getQueryData<ReturnType<typeof board>>(["tasks", "p"]);
  const tasks = data?.columns[0].tasks;
  expect(tasks?.find((t) => t.id === "t1")).toMatchObject({
    title: "t1",
    attachmentCount: 3,
  });
  expect(tasks?.find((t) => t.id === "t2")?.attachmentCount).toBe(5);
});

it("skips the request when no cached board shows the task", async () => {
  const client = new QueryClient();
  client.setQueryData(["tasks", "p"], board());
  await refreshBoardAttachmentCount(client, "other");
  expect(getTask).not.toHaveBeenCalled();
});
