/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  continueNow,
  getAwaiting,
  registerLearnBar,
  setAwaiting,
  setPendingHandler,
  useAwaiting,
  useLearnBarPresent,
} from "../pendingAdvance";

afterEach(() => {
  setPendingHandler(null);
  setAwaiting(null);
});

// The player owns the wait between two ayahs; the learn bar is where "Nastavi" is pressed.
describe("pendingAdvance: continuing", () => {
  it("calls the handler the player registered", () => {
    const handler = vi.fn();
    setPendingHandler(handler);
    continueNow();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does nothing when no player is registered", () => {
    expect(() => continueNow()).not.toThrow();
  });

  it("forgets a handler that was taken away, and keeps only the last one", () => {
    const first = vi.fn();
    const second = vi.fn();
    setPendingHandler(first);
    setPendingHandler(null);
    continueNow();
    expect(first).not.toHaveBeenCalled();
    setPendingHandler(first);
    setPendingHandler(second);
    continueNow();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe("pendingAdvance: the waiting state", () => {
  it("is null until the player waits", () => {
    expect(getAwaiting()).toBeNull();
    const { result } = renderHook(() => useAwaiting());
    expect(result.current).toBeNull();
  });

  it("tells whoever listens the seconds left, or null for a wait without a countdown", () => {
    const { result } = renderHook(() => useAwaiting());
    act(() => setAwaiting({ countdown: 3 }));
    expect(result.current).toEqual({ countdown: 3 });
    act(() => setAwaiting({ countdown: 2 }));
    expect(result.current).toEqual({ countdown: 2 });
    act(() => setAwaiting({ countdown: null }));
    expect(result.current).toEqual({ countdown: null });
    act(() => setAwaiting(null));
    expect(result.current).toBeNull();
  });

  it("keeps the same value when nothing changed, so listeners do not render again", () => {
    setAwaiting({ countdown: 3 });
    const before = getAwaiting();
    setAwaiting({ countdown: 3 });
    expect(getAwaiting()).toBe(before);
  });
});

// The learn bar takes the player bar's place; the player hides its own bar while one is there.
describe("pendingAdvance: a learn bar in the page", () => {
  it("is present from registering until its cleanup runs", () => {
    const { result } = renderHook(() => useLearnBarPresent());
    expect(result.current).toBe(false);
    let leave = () => {};
    act(() => {
      leave = registerLearnBar();
    });
    expect(result.current).toBe(true);
    act(() => leave());
    expect(result.current).toBe(false);
  });

  it("stays present while any bar is left (a new page mounts before the old one leaves)", () => {
    const { result } = renderHook(() => useLearnBarPresent());
    let leaveOld = () => {};
    let leaveNew = () => {};
    act(() => {
      leaveOld = registerLearnBar();
      leaveNew = registerLearnBar();
    });
    act(() => leaveOld());
    expect(result.current).toBe(true);
    act(() => leaveNew());
    expect(result.current).toBe(false);
  });
});
