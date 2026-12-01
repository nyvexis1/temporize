// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRafThrottle } from "../../src/react";

let frames: FrameRequestCallback[];
let cancelFrame: ReturnType<typeof vi.fn>;

beforeEach(() => {
  frames = [];
  cancelFrame = vi.fn();
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    }),
  );
  vi.stubGlobal("cancelAnimationFrame", cancelFrame);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function runLatestFrame(): void {
  const frame = frames.at(-1);
  if (frame === undefined) throw new Error("no animation frame was scheduled");
  frame(0);
}

describe("React useRafThrottle", () => {
  it("runs several calls in one frame once, with the latest arguments", () => {
    const fn = vi.fn<(value: number) => void>();
    const { result } = renderHook(() => useRafThrottle(fn));

    act(() => {
      result.current(1);
      result.current(2);
      result.current(3);
    });

    expect(frames).toHaveLength(1);
    expect(fn).not.toHaveBeenCalled();

    act(() => {
      runLatestFrame();
    });

    expect(fn).toHaveBeenCalledOnce();
    expect(fn).toHaveBeenCalledWith(3);
  });

  it("schedules a new frame once the previous one has run", () => {
    const fn = vi.fn<(value: number) => void>();
    const { result } = renderHook(() => useRafThrottle(fn));

    act(() => {
      result.current(1);
      runLatestFrame();
    });
    act(() => {
      result.current(2);
      runLatestFrame();
    });

    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenNthCalledWith(1, 1);
    expect(fn).toHaveBeenNthCalledWith(2, 2);
  });

  it("returns the same function across re-renders", () => {
    const firstFn = vi.fn();
    const secondFn = vi.fn();
    const { result, rerender } = renderHook(({ fn }) => useRafThrottle(fn), {
      initialProps: { fn: firstFn },
    });
    const firstReference = result.current;

    rerender({ fn: secondFn });
    rerender({ fn: firstFn });

    expect(result.current).toBe(firstReference);
  });

  it("invokes the latest callback after a re-render", () => {
    const firstFn = vi.fn<(value: string) => void>();
    const secondFn = vi.fn<(value: string) => void>();
    const { result, rerender } = renderHook(({ fn }) => useRafThrottle(fn), {
      initialProps: { fn: firstFn },
    });

    rerender({ fn: secondFn });
    act(() => {
      result.current("latest");
      runLatestFrame();
    });

    expect(firstFn).not.toHaveBeenCalled();
    expect(secondFn).toHaveBeenCalledOnce();
    expect(secondFn).toHaveBeenCalledWith("latest");
  });

  it("cancels a scheduled frame on unmount", () => {
    const fn = vi.fn();
    const { result, unmount } = renderHook(() => useRafThrottle(fn));

    act(() => {
      result.current();
    });
    const scheduled = frames.length;
    unmount();

    expect(cancelFrame).toHaveBeenCalledWith(scheduled);
    expect(fn).not.toHaveBeenCalled();
  });
});
