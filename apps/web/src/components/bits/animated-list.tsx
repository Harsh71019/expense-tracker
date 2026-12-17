"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

export type AnimatedListProps = Readonly<{
  children: ReactNode;
  className?: string;
}>;

export type AnimatedListItemProps = Readonly<{
  children: ReactNode;
  index?: number;
  className?: string;
}>;

export function AnimatedList({ children, className = "" }: AnimatedListProps): ReactNode {
  return <div className={className}>{children}</div>;
}

export function AnimatedListItem({
  children,
  index = 0,
  className = ""
}: AnimatedListItemProps): ReactNode {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const shouldReduce = mounted && reduced === true;

  return (
    <motion.div
      initial={shouldReduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        shouldReduce
          ? { duration: 0 }
          : {
              duration: 0.28,
              delay: Math.min(index * 0.04, 0.24),
              ease: [0.16, 1, 0.3, 1]
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
