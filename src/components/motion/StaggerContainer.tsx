import { motion, type HTMLMotionProps, type Variants } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { forwardRef, type HTMLAttributes, type ReactNode } from "react";

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.02,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  },
};

type StaggerContainerProps = HTMLMotionProps<"div"> & {
  children: ReactNode;
  stagger?: number;
  delayChildren?: number;
};

export const StaggerContainer = forwardRef<HTMLDivElement, StaggerContainerProps>(
  ({ children, stagger = 0.05, delayChildren = 0.02, ...rest }, ref) => {
    const reduced = useReducedMotion();
    if (reduced) {
      return (
        <div ref={ref} {...(rest as unknown as HTMLAttributes<HTMLDivElement>)}>
          {children}
        </div>
      );
    }
    return (
      <motion.div
        ref={ref}
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: stagger, delayChildren } },
        }}
        initial="hidden"
        animate="show"
        {...rest}
      >
        {children}
      </motion.div>
    );
  }
);
StaggerContainer.displayName = "StaggerContainer";

type StaggerItemProps = HTMLMotionProps<"div"> & { children: ReactNode };

export const StaggerItem = forwardRef<HTMLDivElement, StaggerItemProps>(
  ({ children, ...rest }, ref) => {
    const reduced = useReducedMotion();
    if (reduced) {
      return (
        <div ref={ref} {...(rest as unknown as HTMLAttributes<HTMLDivElement>)}>
          {children}
        </div>
      );
    }
    return (
      <motion.div ref={ref} variants={itemVariants} {...rest}>
        {children}
      </motion.div>
    );
  }
);
StaggerItem.displayName = "StaggerItem";

export { containerVariants, itemVariants };
