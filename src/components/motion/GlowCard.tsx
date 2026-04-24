import { useRef, type HTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface GlowCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  glowColor?: string;
  disableLift?: boolean;
}

/**
 * Wraps content with a hover-lift + cursor-follow radial glow.
 * Visual baseline (at rest) is unchanged — only behavior on hover.
 */
export function GlowCard({
  children,
  className,
  glowColor = "hsla(51, 100%, 50%, 0.10)",
  disableLift = false,
  ...rest
}: GlowCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduced) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      className={cn("group/glow relative", !disableLift && !reduced && "hover-lift", className)}
      style={{
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ["--glow-color" as any]: glowColor,
      }}
      {...rest}
    >
      {children}
      {!reduced && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/glow:opacity-100"
          style={{
            background:
              "radial-gradient(400px circle at var(--mx, 50%) var(--my, 50%), var(--glow-color), transparent 40%)",
          }}
        />
      )}
    </div>
  );
}
