import { cn } from "@/lib/utils";

type Status = "pending" | "published" | "error" | "downloading" | "idle" | "live";

const statusClass: Record<Status, string> = {
  pending: "bg-primary animate-pulse-soft",
  published: "bg-emerald-500",
  error: "bg-destructive animate-shake",
  downloading: "bg-primary animate-spin-slow",
  idle: "bg-muted-foreground",
  live: "bg-emerald-500 animate-pulse-soft",
};

interface StatusDotProps {
  status: Status;
  className?: string;
  size?: number;
}

export function StatusDot({ status, className, size = 8 }: StatusDotProps) {
  return (
    <span
      aria-hidden
      className={cn("inline-block rounded-full", statusClass[status], className)}
      style={{ width: size, height: size }}
    />
  );
}
