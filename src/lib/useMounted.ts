"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const onClient = () => true;
const onServer = () => false;

/**
 * False in the static HTML and while it hydrates, true after. For what the build cannot know:
 * stored progress, today's date. Render the same shape either way, so nothing moves when it turns.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, onClient, onServer);
}
