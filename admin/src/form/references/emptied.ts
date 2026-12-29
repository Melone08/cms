import { useEffect, useRef } from "react";
import { focusWhenPresent } from "../../lib/focus";

/** On a phone "Remove" is an item of a menu, which moves the focus for a few frames as it closes. */
export const MENU_CLOSE_FRAMES = 12;

/**
 * Keeps the focus on a field that its "Remove" button empties: that button goes away with the
 * value, and the control with `id`, which takes its place, gets the focus. Returns what the button
 * calls first.
 */
export function useEmptied(id: string, empty: boolean): () => void {
  const emptied = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!emptied.current || !empty) return;
    emptied.current = false;
    stop.current = focusWhenPresent(id, MENU_CLOSE_FRAMES);
  });
  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );
  return () => {
    emptied.current = true;
  };
}
