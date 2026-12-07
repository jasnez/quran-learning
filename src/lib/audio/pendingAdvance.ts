"use client";

import { useSyncExternalStore } from "react";

/**
 * What the audio player and the learn bar tell each other (Phase 4, D8). On the learning screen
 * one bar is shown, the learn bar, while the player keeps the audio logic it owns:
 *
 * - the player says when it waits between two ayahs ("pause after ayah") and how to go on;
 *   the learn bar shows "Nastavi" with the seconds left and calls continueNow();
 * - the learn bar says that it is in the page; the player hides its own bar while one is.
 *
 * Module state, not the player store: none of it is about what plays, and it lives only as long
 * as the two components are mounted.
 */

/** countdown: seconds left, or null when the player waits for the reader. */
export type Awaiting = { countdown: number | null } | null;

let handler: (() => void) | null = null;
let awaiting: Awaiting = null;
let learnBars = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  for (const listener of listeners) listener();
}

/** The player registers how to continue past the wait; null when it leaves. */
export function setPendingHandler(fn: (() => void) | null): void {
  handler = fn;
}

/** "Nastavi": go on to the next ayah now. Nothing happens when no player waits. */
export function continueNow(): void {
  handler?.();
}

/** The player's waiting state. The same value is kept when nothing changed. */
export function setAwaiting(next: Awaiting): void {
  if (next === awaiting || (next && awaiting && next.countdown === awaiting.countdown)) return;
  awaiting = next;
  notify();
}

export function getAwaiting(): Awaiting {
  return awaiting;
}

const noAwaiting = () => null;

export function useAwaiting(): Awaiting {
  return useSyncExternalStore(subscribe, getAwaiting, noAwaiting);
}

/** A learn bar entered the page; call the returned function when it leaves. */
export function registerLearnBar(): () => void {
  learnBars += 1;
  notify();
  let left = false;
  return () => {
    if (left) return;
    left = true;
    learnBars -= 1;
    notify();
  };
}

const isLearnBarPresent = () => learnBars > 0;
const noLearnBar = () => false;

export function useLearnBarPresent(): boolean {
  return useSyncExternalStore(subscribe, isLearnBarPresent, noLearnBar);
}
