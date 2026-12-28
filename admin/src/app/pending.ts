import { useEffect, useState } from "react";
import { PENDING_SKELETON_MS } from "../lib/timing";

/** `value` once it has not been `null` for `ms` milliseconds; `null` as soon as it is. */
export function useDelayed<T>(value: T | null, ms: number = PENDING_SKELETON_MS): T | null {
  const active = value !== null;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => {
      setShown(true);
    }, ms);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [active, ms]);
  return shown ? value : null;
}
