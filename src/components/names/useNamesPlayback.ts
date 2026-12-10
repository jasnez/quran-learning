"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getNamesAudioUrl } from "@/lib/names/audio";

/**
 * Why the last recording did not sound: "refused" when the browser would not start it
 * (play() rejected with NotAllowedError, e.g. an autoplay policy), "load" for anything else
 * (the file did not load or cannot be played). Only "load" may point at the network.
 */
export type NamesPlaybackError = "load" | "refused";

type PlaybackState = {
  /** Number (1 to total) of the name that sounds, or null. */
  playingIndex: number | null;
  /** True while the names play one after another. */
  sequence: boolean;
  /** Why the last recording did not sound, or null. */
  error: NamesPlaybackError | null;
};

const IDLE: PlaybackState = { playingIndex: null, sequence: false, error: null };
const getIdle = () => IDLE;

/**
 * Plays the names with one audio element, made on the first tap and never preloaded (99
 * elements used to fetch 99 files when the page opened, QA section 6). Plain code, not hooks:
 * the audio events need the state of the moment they fire.
 *
 * A failed recording is never silent: playback stops, no name stays marked, `error` is set.
 */
function createNamesPlayer(total: number) {
  let state = IDLE;
  let audio: HTMLAudioElement | null = null;
  const listeners = new Set<() => void>();

  const apply = (next: PlaybackState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const fail = (error: NamesPlaybackError) => {
    audio?.pause();
    apply({ playingIndex: null, sequence: false, error });
  };
  const onError = () => fail("load");

  const onEnded = () => {
    const { playingIndex, sequence } = state;
    if (sequence && playingIndex !== null && playingIndex < total) start(playingIndex + 1, true);
    else apply(IDLE);
  };

  function start(index: number, sequence: boolean) {
    if (!audio) {
      audio = new Audio();
      audio.preload = "none";
      audio.addEventListener("ended", onEnded);
      audio.addEventListener("error", onError);
    }
    audio.src = getNamesAudioUrl(index);
    apply({ playingIndex: index, sequence, error: null });
    audio.play()?.catch((reason: unknown) => {
      // A DOMException; read its name without relying on it being an Error in every engine.
      const name = typeof reason === "object" && reason !== null ? (reason as { name?: unknown }).name : undefined;
      // Choosing another name interrupts the pending play(): that is not a failure.
      if (name === "AbortError") return;
      if (state.playingIndex === index) fail(name === "NotAllowedError" ? "refused" : "load");
    });
  }

  const stop = () => {
    audio?.pause();
    apply(IDLE);
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState: () => state,
    /** Plays one name; a tap on the name that is playing alone stops it. */
    playOne(index: number) {
      if (state.playingIndex === index && !state.sequence) stop();
      else start(index, false);
    },
    /** Plays all names in order from the first, and stops after the last. */
    playAll: () => start(1, true),
    stop,
    /** The page is left: the sound stops and the element is let go (a later play makes a new one). */
    destroy() {
      if (!audio) return;
      audio.pause();
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio = null;
      state = IDLE;
    },
  };
}

/** Playback state of the 99 names and its controls (see createNamesPlayer). */
export function useNamesPlayback(total: number): PlaybackState & {
  playOne: (index: number) => void;
  playAll: () => void;
  stop: () => void;
} {
  // One player per mount; the number of names does not change while the page is open.
  const [player] = useState(() => createNamesPlayer(total));
  const state = useSyncExternalStore(player.subscribe, player.getState, getIdle);
  useEffect(() => () => player.destroy(), [player]);
  return { ...state, playOne: player.playOne, playAll: player.playAll, stop: player.stop };
}
