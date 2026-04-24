// Stable gradient palette per category for image placeholders
const PALETTES: Array<[string, string, string]> = [
  ["from-indigo-500", "via-purple-500", "to-pink-500"],
  ["from-blue-500", "via-cyan-500", "to-teal-400"],
  ["from-amber-500", "via-orange-500", "to-rose-500"],
  ["from-emerald-500", "via-green-500", "to-lime-400"],
  ["from-fuchsia-500", "via-pink-500", "to-rose-500"],
  ["from-sky-500", "via-blue-500", "to-indigo-500"],
  ["from-violet-500", "via-purple-500", "to-indigo-500"],
  ["from-yellow-500", "via-orange-500", "to-red-500"],
  ["from-teal-500", "via-emerald-500", "to-green-500"],
  ["from-rose-500", "via-red-500", "to-orange-500"],
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function gradientFor(seed: string | null | undefined): string {
  const key = (seed || "default").toLowerCase().trim();
  const palette = PALETTES[hash(key) % PALETTES.length];
  return `bg-gradient-to-br ${palette.join(" ")}`;
}

export function initialFor(text: string | null | undefined): string {
  return (text || "?").trim().charAt(0).toUpperCase() || "?";
}
