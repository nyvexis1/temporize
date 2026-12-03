import { afterEach, describe, expect, it, vi } from "vitest";
import { poll, TemporizeAbortError, TemporizeTimeoutError } from "../src";

afterEach(() => {
  vi.useRealTimers();
});

describe("poll", () => {
  it("stops when the until predicate is satisfied", async () => {
    vi.useFakeTimers();
    const fn = vi
      .fn<() => Promise<{ status: string }>>()
      .mockResolvedValueOnce({ status: "queued" })
      .mockResolvedValueOnce({ status: "running" })
      .mockResolvedValue({ status: "done" });
    const wrapped = poll(fn, 10, {
      until: (job) => job.status === "done",
    });
    const result = wrapped();

    await vi.advanceTimersByTimeAsync(20);
    await expect(result).resolves.toEqual({ status: "done" });
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("rejects with the completed attempt count when attempts are exhausted", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async () => false);
    const wrapped = poll(fn, 5, { attempts: 3 });
    const result = wrapped();
    const rejection = expect(result).rejects.toMatchObject({
      name: "TemporizeTimeoutError",
      attempts: 3,
    });

    await vi.advanceTimersByTimeAsync(10);
    await rejection;
    await expect(result).rejects.toBeInstanceOf(TemporizeTimeoutError);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("enforces one overall timeout while an attempt is still active", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(() => new Promise<boolean>(() => undefined));
    const wrapped = poll(fn, 10, { timeout: 25 });
    const result = wrapped();
    const rejection = expect(result).rejects.toMatchObject({
      name: "TemporizeTimeoutError",
      attempts: 1,
    });

    await vi.advanceTimersByTimeAsync(25);
    await rejection;
    expect(fn).toHaveBeenCalledOnce();
  });

  it("counts a failed attempt and continues polling", async () => {
    vi.useFakeTimers();
    const failure = new Error("network blip");
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce("")
      .mockResolvedValue("ready");
    const wrapped = poll(fn, 5, { attempts: 3 });
    const result = wrapped();

    await vi.advanceTimersByTimeAsync(10);
    await expect(result).resolves.toBe("ready");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("stops mid-poll when its signal aborts", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const fn = vi.fn(async () => false);
    const wrapped = poll(fn, 1_000, { signal: controller.signal });
    const result = wrapped();
    const rejection = expect(result).rejects.toBeInstanceOf(TemporizeAbortError);
    await vi.advanceTimersByTimeAsync(0);

    controller.abort();
    await rejection;
    expect(fn).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not time out early when the budget exceeds the timer limit", async () => {
    const wrapped = poll(
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return true;
      },
      10,
      { timeout: 30 * 86_400_000 },
    );
    await expect(wrapped()).resolves.toBe(true);
  });

  it("rejects before the first attempt when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fn = vi.fn(async () => true);
    const wrapped = poll(fn, 10, { signal: controller.signal });

    await expect(wrapped()).rejects.toBeInstanceOf(TemporizeAbortError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("times out before the first attempt when the budget is zero", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async () => false);
    const wrapped = poll(fn, 10, { timeout: 0 });

    await expect(wrapped()).rejects.toMatchObject({
      name: "TemporizeTimeoutError",
      attempts: 0,
    });
    expect(fn).not.toHaveBeenCalled();
  });

  it("counts a synchronous throw as a failed attempt and continues", async () => {
    vi.useFakeTimers();
    const failure = new Error("sync failure");
    const fn = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => {
        throw failure;
      })
      .mockResolvedValueOnce("ready");
    const wrapped = poll(fn, 5, { attempts: 2 });
    const result = wrapped();

    await vi.advanceTimersByTimeAsync(5);
    await expect(result).resolves.toBe("ready");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("records a synchronous throw when attempts are exhausted", async () => {
    const failure = new Error("sync failure");
    const fn = vi.fn(() => {
      throw failure;
    });
    const wrapped = poll(fn, 5, { attempts: 1 });

    await expect(wrapped()).rejects.toMatchObject({
      name: "TemporizeTimeoutError",
      message: "Polling attempts exhausted",
      attempts: 1,
      cause: failure,
    });
  });

  it("aborts while an attempt is in flight", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const removeListener = vi.spyOn(controller.signal, "removeEventListener");
    const fn = vi.fn(() => new Promise<boolean>(() => undefined));
    const wrapped = poll(fn, 10, {
      signal: controller.signal,
      timeout: 1_000,
    });
    const result = wrapped();
    const rejection = expect(result).rejects.toBeInstanceOf(TemporizeAbortError);
    expect(vi.getTimerCount()).toBe(1);

    controller.abort();
    await rejection;
    expect(fn).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
    expect(removeListener).toHaveBeenCalledWith("abort", expect.any(Function));
  });
});
