import { describe, expect, it } from "vite-plus/test";
import type { Checklist } from "@/types/checklist";
import {
  deleteChecklistPatch,
  deleteItemPatch,
  renameChecklistPatch,
  reorderChecklistsPatch,
  reorderItemsPatch,
  updateItemPatch,
} from "./checklist-patches";

const item = (id: string) => ({
  id,
  checklistId: "c1",
  title: id,
  isCompleted: false,
  position: 0,
  completedAt: null,
  createdAt: "",
  updatedAt: "",
});
const list = (id: string, items = [item("a"), item("b")]) => ({
  id,
  taskId: "t",
  title: id,
  position: 0,
  createdAt: "",
  updatedAt: "",
  items,
});
const lists = [list("c1"), list("c2", [])] as unknown as Checklist[];

describe("checklist patches", () => {
  it("renames, deletes and reorders checklists", () => {
    expect(
      renameChecklistPatch(lists, { checklistId: "c1", title: "X" })[0]?.title,
    ).toBe("X");
    expect(
      deleteChecklistPatch(lists, { checklistId: "c1" }).map((l) => l.id),
    ).toEqual(["c2"]);
    expect(
      reorderChecklistsPatch(lists, { checklistIds: ["c2", "c1"] }).map(
        (l) => l.id,
      ),
    ).toEqual(["c2", "c1"]);
  });

  it("updates, deletes and reorders items in one checklist only", () => {
    const toggled = updateItemPatch(lists, {
      checklistId: "c1",
      itemId: "b",
      isCompleted: true,
    });
    expect(toggled[0]?.items.map((i) => i.isCompleted)).toEqual([false, true]);
    expect(toggled[1]).toBe(lists[1]);
    expect(
      deleteItemPatch(lists, { checklistId: "c1", itemId: "a" })[0]?.items.map(
        (i) => i.id,
      ),
    ).toEqual(["b"]);
    expect(
      reorderItemsPatch(lists, {
        checklistId: "c1",
        itemIds: ["b", "a"],
      })[0]?.items.map((i) => i.id),
    ).toEqual(["b", "a"]);
  });
});
