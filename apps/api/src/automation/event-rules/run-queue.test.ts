import { describe, expect, it, vi } from "vite-plus/test";
import { createRunQueue } from "./run-queue";

describe("createRunQueue", () => {
  it("does not start a job before the caller continues", async () => {
    const queue = createRunQueue(() => {});
    const order: string[] = [];
    queue.enqueue("p", async () => {
      order.push("job");
    });
    order.push("caller");
    await Promise.resolve();
    expect(order).toEqual(["caller"]);
    await queue.drain();
    expect(order).toEqual(["caller", "job"]);
  });

  it("runs one key's jobs in order and survives failures", async () => {
    const onError = vi.fn();
    const queue = createRunQueue(onError);
    const order: number[] = [];
    queue.enqueue("p", async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      order.push(1);
      throw new Error("boom");
    });
    queue.enqueue("p", async () => {
      order.push(2);
    });
    await queue.drain();
    expect(order).toEqual([1, 2]);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("drains jobs queued by other jobs", async () => {
    const queue = createRunQueue(() => {});
    let nested = false;
    queue.enqueue("p", async () => {
      queue.enqueue("q", async () => {
        nested = true;
      });
    });
    await queue.drain();
    expect(nested).toBe(true);
  });

  it("stops taking jobs and gives up waiting after the timeout", async () => {
    const onError = vi.fn();
    const queue = createRunQueue(onError);
    queue.enqueue("p", () => new Promise(() => {}));
    expect(await queue.stop(10)).toBe(1);
    queue.enqueue("p", async () => {});
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("reports nothing dropped when queued jobs finish in time", async () => {
    const queue = createRunQueue(() => {});
    queue.enqueue("p", async () => {});
    expect(await queue.stop(1000)).toBe(0);
  });
});
