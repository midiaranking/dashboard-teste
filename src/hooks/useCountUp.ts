import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./useReducedMotion";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export interface UseCountUpOptions {
  duration?: number;
  start?: number;
  enabled?: boolean;
}

export function useCountUp(target: number, { duration = 1500, start = 0, enabled = true }: UseCountUpOptions = {}) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState<number>(enabled && !reduced ? start : target);
  const rafRef = useRef<number | null>(null);
  const startedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!enabled || reduced || !Number.isFinite(target)) {
      setValue(target);
      return;
    }
    if (startedRef.current && value === target) return;

    startedRef.current = true;
    const from = value;
    const startTs = performance.now();
    const delta = target - from;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = easeOutCubic(t);
      setValue(from + delta * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration, enabled, reduced]);

  return value;
}
