import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { useListKeys } from "./use-list-keys";

describe("useListKeys", () => {
  it("keeps an added item's key across renders", () => {
    const { result, rerender } = renderHook(({ n }) => useListKeys(n), {
      initialProps: { n: 1 },
    });
    rerender({ n: 2 });
    const added = result.current.keys[1];
    rerender({ n: 2 });
    rerender({ n: 2 });
    expect(result.current.keys[1]).toBe(added);
  });

  it("follows removes and moves", () => {
    const { result, rerender } = renderHook(({ n }) => useListKeys(n), {
      initialProps: { n: 3 },
    });
    const [a, b, c] = result.current.keys;
    result.current.move(0, 2);
    rerender({ n: 3 });
    expect(result.current.keys).toEqual([b, c, a]);
    result.current.remove(1);
    rerender({ n: 2 });
    expect(result.current.keys).toEqual([b, a]);
  });
});
