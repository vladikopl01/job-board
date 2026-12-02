"use client";

import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import { Loader2Icon, RefreshCwIcon } from "lucide-react";
import { animate } from "motion/mini";
import { useEffect, useRef, type ComponentProps } from "react";

function Spinner({
  className,
  ref,
  spinning = true,
  variant = "loader",
  ...props
}: ComponentProps<"svg"> & { spinning?: boolean; variant?: "loader" | "refresh" }) {
  const iconRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const icon = iconRef.current;
    if (!spinning || typeof icon?.animate !== "function") return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let rotation: ReturnType<typeof animate> | undefined;
    const syncRotation = () => {
      if (reducedMotion?.matches) {
        rotation?.cancel();
        rotation = undefined;
      } else {
        rotation ??= animate(
          icon,
          { transform: ["rotate(0deg)", "rotate(360deg)"] },
          {
            duration: 1,
            ease: "linear",
            repeat: Infinity,
          },
        );
      }
    };
    syncRotation();
    reducedMotion?.addEventListener?.("change", syncRotation);
    return () => {
      reducedMotion?.removeEventListener?.("change", syncRotation);
      rotation?.cancel();
    };
  }, [spinning, variant]);

  const Icon = variant === "refresh" ? RefreshCwIcon : Loader2Icon;
  return useRender({
    render: <Icon />,
    ref: [iconRef, ref ?? null],
    state: { slot: "spinner", spinning },
    props: {
      "aria-hidden": true,
      className: cn(
        "origin-center",
        variant === "loader" && "size-4 text-muted-foreground",
        className,
      ),
      ...props,
    },
  });
}

export { Spinner };
