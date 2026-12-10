/**
 * @vitest-environment jsdom
 *
 * One audio element for the 99 names: a tap plays one name, "Pusti redom" plays them in order
 * and stops after the last. A recording that does not load stops everything and says so; it
 * never leaves a row marked as playing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { getNamesAudioUrl } from "@/lib/names/audio";
import { useNamesPlayback } from "../useNamesPlayback";

/** A stand-in for HTMLAudioElement that records what the hook asks of it. */
class FakeAudio {
  static made: FakeAudio[] = [];
  static rejectPlayWith: Error | null = null;
  src = "";
  preload = "";
  paused = true;
  plays = 0;
  private handlers = new Map<string, Set<() => void>>();
  constructor() {
    FakeAudio.made.push(this);
  }
  addEventListener(type: string, fn: () => void) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: () => void) {
    this.handlers.get(type)?.delete(fn);
  }
  play() {
    this.plays += 1;
    this.paused = false;
    return FakeAudio.rejectPlayWith ? Promise.reject(FakeAudio.rejectPlayWith) : Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  emit(type: string) {
    for (const fn of this.handlers.get(type) ?? []) fn();
  }
  listenerCount() {
    return [...this.handlers.values()].reduce((n, set) => n + set.size, 0);
  }
}

const audio = () => FakeAudio.made[0];

beforeEach(() => {
  FakeAudio.made = [];
  FakeAudio.rejectPlayWith = null;
  vi.stubGlobal("Audio", FakeAudio);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useNamesPlayback", () => {
  it("starts with nothing playing and makes no audio element until asked", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    expect(result.current).toMatchObject({ playingIndex: null, sequence: false, error: null });
    expect(FakeAudio.made).toHaveLength(0);
  });

  it("plays one name from its file, without preloading", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playOne(5));
    expect(FakeAudio.made).toHaveLength(1);
    expect(audio().preload).toBe("none");
    expect(audio().src).toBe(getNamesAudioUrl(5));
    expect(audio().plays).toBe(1);
    expect(result.current).toMatchObject({ playingIndex: 5, sequence: false });
  });

  it("stops after a single name ends, and does not go on to the next", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playOne(5));
    act(() => audio().emit("ended"));
    expect(result.current.playingIndex).toBeNull();
    expect(audio().plays).toBe(1);
  });

  it("a tap on the name that is playing stops it; a tap on another one plays that one", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playOne(5));
    act(() => result.current.playOne(7));
    expect(result.current.playingIndex).toBe(7);
    expect(audio().src).toBe(getNamesAudioUrl(7));
    expect(FakeAudio.made).toHaveLength(1);
    act(() => result.current.playOne(7));
    expect(result.current.playingIndex).toBeNull();
    expect(audio().paused).toBe(true);
  });

  it("plays all in order from the first, and stops after the last", () => {
    const { result } = renderHook(() => useNamesPlayback(3));
    act(() => result.current.playAll());
    expect(result.current).toMatchObject({ playingIndex: 1, sequence: true });
    act(() => audio().emit("ended"));
    expect(result.current.playingIndex).toBe(2);
    expect(audio().src).toBe(getNamesAudioUrl(2));
    act(() => audio().emit("ended"));
    expect(result.current.playingIndex).toBe(3);
    act(() => audio().emit("ended"));
    expect(result.current).toMatchObject({ playingIndex: null, sequence: false, error: null });
    expect(audio().plays).toBe(3);
  });

  it("stop ends a sequence", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playAll());
    act(() => result.current.stop());
    expect(result.current).toMatchObject({ playingIndex: null, sequence: false });
    expect(audio().paused).toBe(true);
    act(() => audio().emit("ended"));
    expect(result.current.playingIndex).toBeNull();
  });

  it("a tap on a name during a sequence plays only that name", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playAll());
    act(() => result.current.playOne(40));
    expect(result.current).toMatchObject({ playingIndex: 40, sequence: false });
    act(() => audio().emit("ended"));
    expect(result.current.playingIndex).toBeNull();
  });

  it("when a recording does not load: nothing is playing, the sequence is over, and it says so", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playAll());
    act(() => audio().emit("ended"));
    act(() => audio().emit("error"));
    expect(result.current).toMatchObject({ playingIndex: null, sequence: false, error: "load" });
  });

  it("a play() that fails for another reason than a refusal counts as a load failure", async () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    FakeAudio.rejectPlayWith = new DOMException("no supported sources", "NotSupportedError");
    await act(async () => result.current.playOne(3));
    expect(result.current).toMatchObject({ playingIndex: null, sequence: false, error: "load" });
  });

  it("clears the error on the next try", () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playOne(1));
    act(() => audio().emit("error"));
    expect(result.current.error).toBe("load");
    act(() => result.current.playOne(1));
    expect(result.current).toMatchObject({ playingIndex: 1, error: null });
  });

  it("a play() the browser refuses is told apart from a load failure; the abort of choosing another name is no error", async () => {
    const { result } = renderHook(() => useNamesPlayback(99));
    FakeAudio.rejectPlayWith = new DOMException("interrupted by a new load", "AbortError");
    await act(async () => result.current.playOne(1));
    expect(result.current).toMatchObject({ playingIndex: 1, error: null });

    FakeAudio.rejectPlayWith = new DOMException("not allowed", "NotAllowedError");
    await act(async () => result.current.playAll());
    expect(result.current).toMatchObject({ playingIndex: null, sequence: false, error: "refused" });
    expect(audio().paused).toBe(true);
  });

  it("stops the sound and lets go of its listeners when the page is left", () => {
    const { result, unmount } = renderHook(() => useNamesPlayback(99));
    act(() => result.current.playAll());
    unmount();
    expect(audio().paused).toBe(true);
    expect(audio().listenerCount()).toBe(0);
  });
});
