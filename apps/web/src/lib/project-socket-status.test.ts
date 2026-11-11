import { describe, expect, it } from "vite-plus/test";
import {
  isProjectSocketOpen,
  markProjectSocketOpen,
} from "./project-socket-status";

describe("project socket status", () => {
  it("stays open until every socket for the project closes", () => {
    markProjectSocketOpen("p1", true);
    markProjectSocketOpen("p1", true);
    markProjectSocketOpen("p1", false);
    expect(isProjectSocketOpen("p1")).toBe(true);
    markProjectSocketOpen("p1", false);
    expect(isProjectSocketOpen("p1")).toBe(false);
    expect(isProjectSocketOpen("p2")).toBe(false);
  });
});
