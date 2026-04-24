import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { MenuGroup } from "./types";

interface SidebarGroupProps {
  group: MenuGroup;
}

export function SidebarGroup({ group }: SidebarGroupProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const active =
    location.pathname === group.hubPath ||
    group.children.some((c) => location.pathname === c.id);

  return (
    <div className="relative group/item">
      <button
        type="button"
        aria-label={group.label}
        onClick={() => navigate(group.hubPath)}
        className={cn(
          "p-3 rounded-2xl transition-all duration-200 shrink-0 block relative",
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
        <group.icon
          size={22}
          className={cn(
            "transition-transform duration-200",
            !active && "group-hover/item:rotate-[5deg]"
          )}
        />
      </button>
      <span className="absolute left-full ml-4 top-1/2 -translate-y-1/2 px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded opacity-0 -translate-x-1 group-hover/item:opacity-100 group-hover/item:translate-x-0 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-md">
        {group.label}
      </span>
    </div>
  );
}
