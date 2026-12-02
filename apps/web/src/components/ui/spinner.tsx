import { cn } from "cn";
import { Loader2Icon, RefreshCwIcon } from "lucide-react";
import type { ComponentProps } from "react";

function Spinner({
  className,
  spinning = true,
  variant = "loader",
  ...props
}: ComponentProps<"svg"> & { spinning?: boolean; variant?: "loader" | "refresh" }) {
  const Icon = variant === "refresh" ? RefreshCwIcon : Loader2Icon;
  return (
    <Icon
      data-slot="spinner"
      data-spinning={spinning ? "" : undefined}
      aria-hidden="true"
      className={cn(
        "origin-center",
        spinning && "motion-safe:animate-spin",
        variant === "loader" && "size-4 text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { Spinner };
