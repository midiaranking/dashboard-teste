import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { MenuItem } from "./types";

interface SidebarItemProps {
  item: MenuItem;
}

export function SidebarItem({ item }: SidebarItemProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useReducedMotion();
  const active = location.pathname === item.id;

  return (
    <button
      type="button"
      onClick={() => navigate(item.id)}
      className={cn(
        "p-3 rounded-2xl transition-all duration-200 group relative shrink-0",
        active
          ? "bg-secondary text-secondary-foreground shadow-xl"
          : "text-muted-foreground hover:bg-muted hover:text-foreground hover:scale-[1.05]"
      )}
    >
      {active && !reduced && (
        <motion.span
          layoutId="sidebar-indicator"
          className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-full"
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
          aria-hidden
        />
      )}
      {active && reduced && (
        <span
          aria-hidden
          className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-full"
        />
      )}
      <item.icon
        size={22}
        className={cn(
          "transition-all duration-200",
          active
            ? "text-secondary-foreground"
            : "text-muted-foreground group-hover:text-foreground group-hover:rotate-[5deg]"
        )}
      />
      <span className="absolute left-full ml-4 px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-md">
        {item.label}
      </span>
    </button>
  );
}
