import { useEffect, useState } from "react";

/** How long a person is left waiting before the app says why. */
const LONG_MS = 6_000;

/** True once `waiting` has been so for a while without a break. */
export function useLongWait(waiting: boolean): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLong(true), LONG_MS);
    return () => {
      clearTimeout(timer);
      setLong(false);
    };
  }, [waiting]);
  return waiting && long;
}
