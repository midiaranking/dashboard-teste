import { useCallback, useState, type MouseEvent } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface RippleItem {
  id: number;
  x: number;
  y: number;
  size: number;
}

export function useRipple() {
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const reduced = useReducedMotion();

  const addRipple = useCallback(
    (e: MouseEvent<HTMLElement>) => {
      if (reduced) return;
      const target = e.currentTarget;
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const x = e.clientX - rect.left - size / 2;
      const y = e.clientY - rect.top - size / 2;
      const id = Date.now() + Math.random();
      setRipples((r) => [...r, { id, x, y, size }]);
      window.setTimeout(() => {
        setRipples((r) => r.filter((rp) => rp.id !== id));
      }, 520);
    },
    [reduced]
  );

  return { ripples, addRipple };
}

interface RippleContainerProps {
  ripples: RippleItem[];
  color?: string;
}

export function RippleContainer({ ripples, color = "hsl(var(--primary) / 0.35)" }: RippleContainerProps) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {ripples.map((r) => (
        <span
          key={r.id}
          className="absolute rounded-full animate-ripple"
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
            background: color,
          }}
        />
      ))}
    </span>
  );
}
