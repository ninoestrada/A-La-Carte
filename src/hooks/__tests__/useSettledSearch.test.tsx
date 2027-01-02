/**
 * Tests À La Carte's settled search hook.
 * Checks search timing, query changes, and timer cleanup.
 */

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSettledSearch } from "@/hooks/useSettledSearch";

/**
 * Advances the search timer.
 *
 * @param milliseconds - The amount of time to advance.
 */
function advanceSearchTimer(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();

  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("useSettledSearch", () => {
  it("settles the search after the user stops typing", () => {
    const { result, rerender } = renderHook(
      ({ query }) => useSettledSearch(query),
      {
        initialProps: { query: "p" },
      },
    );

    expect(result.current).toBe(false);

    advanceSearchTimer(200);

    rerender({ query: "pasta" });

    advanceSearchTimer(399);

    expect(result.current).toBe(false);

    advanceSearchTimer(1);

    expect(result.current).toBe(true);

    rerender({ query: "pizza" });

    expect(result.current).toBe(false);

    advanceSearchTimer(400);

    expect(result.current).toBe(true);
  });

  it("cancels the pending timer when the search is cleared", () => {
    const { result, rerender } = renderHook(
      ({ query }) => useSettledSearch(query),
      {
        initialProps: { query: "pasta" },
      },
    );

    advanceSearchTimer(200);

    rerender({ query: "" });

    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(0);

    advanceSearchTimer(1000);

    expect(result.current).toBe(false);
  });

  it("cancels the pending timer when unmounted", () => {
    const { unmount } = renderHook(() => useSettledSearch("pasta"));

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
