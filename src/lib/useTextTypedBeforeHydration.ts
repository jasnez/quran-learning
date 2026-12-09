import { useLayoutEffect, type RefObject } from "react";

/**
 * A field of a static page can be typed into before the page's script runs. That text is in the
 * DOM but not in the state, which starts empty, and the next render would write the empty state
 * over it (on a slow load the text was lost in Chromium, Firefox and WebKit). This hands the text
 * to the state when the field comes to life: React leaves a field's value alone while hydrating,
 * so a layout effect still finds it. On a client render the field holds the state already.
 *
 * `adopt` must be stable (a state setter): the effect runs again when it changes.
 */
export function useTextTypedBeforeHydration(
  field: RefObject<HTMLInputElement | null>,
  adopt: (text: string) => void,
): void {
  useLayoutEffect(() => {
    const typed = field.current?.value;
    if (typed) adopt(typed);
  }, [field, adopt]);
}
