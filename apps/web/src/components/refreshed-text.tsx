"use client";

import { animate } from "motion/mini";
import { useEffect, useRef, type ReactNode } from "react";

export function RefreshedText({
  revision,
  children,
}: {
  revision: string | number;
  children: ReactNode;
}) {
  const text = useRef<HTMLSpanElement>(null);
  const previousRevision = useRef(revision);

  useEffect(() => {
    if (previousRevision.current === revision) return;
    previousRevision.current = revision;
    const element = text.current;
    if (
      !element?.animate ||
      !window.matchMedia ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const animation = animate(
      element,
      { opacity: [1, 0.85, 1] },
      {
        duration: 0.18,
        ease: [0.23, 1, 0.32, 1],
      },
    );
    return () => animation.cancel();
  }, [revision]);

  return (
    <span ref={text} data-slot="refreshed-text">
      {children}
    </span>
  );
}
