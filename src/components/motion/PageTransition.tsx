import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { ReactNode } from "react";

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
  /** Key override — defaults to the current pathname. */
  routeKey?: string;
}

/**
 * Wraps a route element or a container of <Routes> and animates
 * entry/exit on every pathname change.
 *
 * Usage in App.tsx:
 *   <PageTransition>
 *     <Routes location={location} key={location.pathname}>...</Routes>
 *   </PageTransition>
 *
 * Or inline around a single route's children.
 */
export function PageTransition({ children, className, routeKey }: PageTransitionProps) {
  const location = useLocation();
  const reduced = useReducedMotion();
  const key = routeKey ?? location.pathname;

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={key}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
        exit={{ opacity: 0, y: -8, transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] } }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
