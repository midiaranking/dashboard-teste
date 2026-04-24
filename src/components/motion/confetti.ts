import confetti from "canvas-confetti";

export function celebrate(origin?: { x: number; y: number }) {
  if (typeof window === "undefined") return;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;

  confetti({
    particleCount: 24,
    spread: 55,
    startVelocity: 28,
    gravity: 0.9,
    ticks: 80,
    scalar: 0.7,
    colors: ["#FFD700", "#FFC700", "#FFE066"],
    origin: origin ?? { x: 0.5, y: 0.4 },
    disableForReducedMotion: true,
  });
}
