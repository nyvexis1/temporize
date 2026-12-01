// @vitest-environment jsdom

import { mount } from "@vue/test-utils";
import { defineComponent, h, type PropType } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useThrottle } from "../../src/vue";
import { TemporizeAbortError, type DebouncedFunction } from "../../src";

afterEach(() => {
  vi.useRealTimers();
});

describe("Vue useThrottle", () => {
  it("invokes on the leading and trailing edges and resolves with the wrapped result", async () => {
    vi.useFakeTimers();
    const fn = vi.fn((value: number) => value * 10);
    let callback: DebouncedFunction<[number], number> | undefined;
    const wrapper = mount(
      defineComponent({
        setup() {
          callback = useThrottle(fn, 20);
          return () => null;
        },
      }),
    );

    await expect(callback?.(1)).resolves.toBe(10);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(1);

    const second = callback?.(2);
    const third = callback?.(3);
    expect(fn).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(19);
    expect(fn).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await expect(second).resolves.toBe(30);
    await expect(third).resolves.toBe(30);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith(3);

    wrapper.unmount();
  });

  it("supports trailing-only timing and keeps a stable identity across updates", async () => {
    vi.useFakeTimers();
    const fn = vi.fn((value: number) => value + 1);
    let callback: DebouncedFunction<[number], number> | undefined;
    const component = defineComponent({
      props: {
        label: { type: String, required: true },
        fn: {
          type: Function as PropType<(value: number) => number>,
          required: true,
        },
      },
      setup(props) {
        callback = useThrottle((value: number) => props.fn(value), 20, {
          leading: false,
        });
        return () => h("div", props.label);
      },
    });
    const wrapper = mount(component, { props: { label: "first", fn } });
    const firstReference = callback;

    await wrapper.setProps({ label: "second" });
    expect(callback).toBe(firstReference);

    const pending = callback?.(4);
    expect(fn).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(20);
    await expect(pending).resolves.toBe(5);
    expect(fn).toHaveBeenCalledTimes(1);

    wrapper.unmount();
  });

  it("cancels pending work on unmount and rejects with TemporizeAbortError", async () => {
    vi.useFakeTimers();
    const fn = vi.fn((value: number) => value * 2);
    let callback: DebouncedFunction<[number], number> | undefined;
    const wrapper = mount(
      defineComponent({
        setup() {
          callback = useThrottle(fn, 20);
          return () => null;
        },
      }),
    );

    await expect(callback?.(1)).resolves.toBe(2);
    expect(fn).toHaveBeenCalledTimes(1);

    const pending = callback?.(2);
    const rejection = expect(pending).rejects.toBeInstanceOf(TemporizeAbortError);

    wrapper.unmount();
    await rejection;
    await vi.advanceTimersByTimeAsync(20);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
