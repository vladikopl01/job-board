import { cn } from "cn";
import type { ComponentProps } from "react";

function ButtonGroup({ className, ...props }: ComponentProps<"fieldset">) {
  return (
    <fieldset
      data-slot="button-group"
      className={cn(
        "flex w-fit min-w-0 items-stretch *:focus-visible:relative *:focus-visible:z-10 [&>input]:flex-1",
        "[&>[data-slot]:has(~[data-slot])]:rounded-e-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-e-md",
        "[&>[data-slot]~[data-slot]]:rounded-s-none [&>[data-slot]~[data-slot]]:border-s-0",
        className,
      )}
      {...props}
    />
  );
}

export { ButtonGroup };
