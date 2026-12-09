import { afterEach, describe, expect, it, vi } from "vitest";
import { retry, TemporizeAbortError, TemporizeTimeoutError } from "../src";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("retry", () => {
  it("succeeds after failures and preserves inferred arguments", async () => {
    vi.useFakeTimers();
    const fn = vi
      .fn<(value: number) => Promise<number>>()
      .mockRejectedValueOnce(new Error("first"))
      .mockRejectedValueOnce(new Error("second"))
      .mockResolvedValue(8);
    const wrapped = retry(fn, { attempts: 3, baseDelay: 10, jitter: false });
    const result = wrapped(4);

    await vi.advanceTimersByTimeAsync(30);
    await expect(result).resolves.toBe(8);
    expect(fn).toHaveBeenCalledTimes(3);
    expect(fn).toHaveBeenNthCalledWith(1, 4);
  });

  it("rejects with a timeout error carrying the last failure after exhausting attempts", async () => {
    vi.useFakeTimers();
    const errors = [new Error("first"), new Error("second"), new Error("last")];
    const fn = vi
      .fn<() => Promise<never>>()
      .mockRejectedValueOnce(errors[0])
      .mockRejectedValueOnce(errors[1])
      .mockRejectedValueOnce(errors[2]);
    const wrapped = retry(fn, { attempts: 3, baseDelay: 1, jitter: false });
    const result = wrapped();
    const rejection = expect(result).rejects.toMatchObject({
      name: "TemporizeTimeoutError",
      attempts: 3,
      cause: errors[2],
    });

    await vi.advanceTimersByTimeAsync(3);
    await rejection;
    await expect(result).rejects.toBeInstanceOf(TemporizeTimeoutError);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("uses shouldRetry to stop early", async () => {
    const error = new Error("permanent");
    const shouldRetry = vi.fn(() => false);
    const fn = vi.fn(() => Promise.reject(error));
    const wrapped = retry(fn, { attempts: 5, shouldRetry });

    await expect(wrapped()).rejects.toBe(error);
    expect(fn).toHaveBeenCalledOnce();
    expect(shouldRetry).toHaveBeenCalledWith(error, 1);
  });

  it("rethrows a non-retryable error unwrapped on the final attempt", async () => {
    vi.useFakeTimers();
    const transient = new Error("transient");
    const permanent = new Error("permanent");
    const fn = vi
      .fn<() => Promise<never>>()
      .mockRejectedValueOnce(transient)
      .mockRejectedValueOnce(permanent);
    const shouldRetry = vi.fn((error: unknown) => error === transient);
    const wrapped = retry(fn, {
      attempts: 2,
      baseDelay: 1,
      jitter: false,
      shouldRetry,
    });
    const rejection = expect(wrapped()).rejects.toBe(permanent);

    await vi.advanceTimersByTimeAsync(1);
    await rejection;
    expect(shouldRetry).toHaveBeenLastCalledWith(permanent, 2);
  });

  it("consults shouldRetry when only one attempt is allowed", async () => {
    const error = new Error("permanent");
    const wrapped = retry(() => Promise.reject(error), {
      attempts: 1,
      shouldRetry: () => false,
    });

    await expect(wrapped()).rejects.toBe(error);
  });

  it("aborts immediately during a backoff delay", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const fn = vi.fn(() => Promise.reject(new Error("temporary")));
    const wrapped = retry(fn, {
      attempts: 5,
      baseDelay: 1_000,
      jitter: false,
      signal: controller.signal,
    });
    const result = wrapped();
    const rejection = expect(result).rejects.toBeInstanceOf(TemporizeAbortError);
    await vi.advanceTimersByTimeAsync(0);

    controller.abort();
    await rejection;
    expect(fn).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aborts immediately while an attempt is in flight", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    let attemptSettled = false;
    const attempt = new Promise<never>(() => undefined);
    const markSettled = (): void => {
      attemptSettled = true;
    };
    void attempt.then(markSettled, markSettled);
    const fn = vi.fn(() => attempt);
    const wrapped = retry(fn, {
      attempts: 3,
      baseDelay: 1_000,
      jitter: false,
      signal: controller.signal,
    });
    const result = wrapped();
    await vi.advanceTimersByTimeAsync(0);

    controller.abort();
    await expect(result).rejects.toBeInstanceOf(TemporizeAbortError);
    expect(fn).toHaveBeenCalledOnce();
    expect(attemptSettled).toBe(false);
  });

  it("uses exponentially growing delays capped by maxDelay", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const starts: number[] = [];
    const fn = vi.fn(async () => {
      starts.push(Date.now());
      if (starts.length < 5) throw new Error("retry");
      return "ok";
    });
    const wrapped = retry(fn, {
      attempts: 5,
      baseDelay: 100,
      maxDelay: 250,
      factor: 2,
      jitter: false,
    });
    const result = wrapped();

    await vi.advanceTimersByTimeAsync(800);
    await expect(result).resolves.toBe("ok");
    expect(starts).toEqual([0, 100, 300, 550, 800]);
  });

  it("rejects immediately when its signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fn = vi.fn(async () => 1);
    const wrapped = retry(fn, { signal: controller.signal });

    await expect(wrapped()).rejects.toBeInstanceOf(TemporizeAbortError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("still makes one attempt when attempts is NaN", async () => {
    const fn = vi.fn(async () => "ok");
    await expect(retry(fn, { attempts: Number.NaN })()).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledOnce();
  });

  it("retries when the wrapped function throws synchronously", async () => {
    vi.useFakeTimers();
    const fn = vi
      .fn<() => Promise<number>>()
      .mockImplementationOnce(() => {
        throw new Error("synchronous");
      })
      .mockResolvedValueOnce(7);
    const wrapped = retry(fn, { attempts: 2, baseDelay: 10, jitter: false });
    const result = wrapped();
    await vi.advanceTimersByTimeAsync(0);
    expect(fn).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(1);

    await vi.advanceTimersByTimeAsync(10);
    await expect(result).resolves.toBe(7);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("waits instead of retrying instantly when the delay exceeds the timer limit", async () => {
    const fn = vi.fn(async () => {
      throw new Error("down");
    });
    const controller = new AbortController();
    const result = retry(fn, {
      baseDelay: 30 * 86_400_000,
      maxDelay: 30 * 86_400_000,
      jitter: false,
      signal: controller.signal,
    })();
    const rejection = expect(result).rejects.toBeInstanceOf(TemporizeAbortError);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fn).toHaveBeenCalledOnce();
    controller.abort();
    await rejection;
  });
});
