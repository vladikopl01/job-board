import { renderElement, type PartProps } from "@ui-sdk/react/primitive";
import { cn } from "cn";

// A breakdown of a total has no single meter value. Its matching list owns keyboard interaction.
export function SegmentedBar({ className, render, ...props }: PartProps<"figure">) {
  return renderElement(
    "figure",
    {
      "data-slot": "segmented-bar",
      className: cn("flex h-4 w-full shrink-0 rounded-full bg-muted", className),
      ...props,
    },
    render,
  );
}

// Groups stay mounted while one expands into the space the others release.
export function SegmentedBarGroup({
  fraction,
  children,
}: {
  fraction: number;
  children: React.ReactNode;
}) {
  return (
    <div
      data-slot="segmented-bar-group"
      className="flex min-w-2 empty:min-w-0 motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out"
      style={{ width: `${fraction * 100}%` }}
    >
      {children}
    </div>
  );
}

export function SegmentedBarPart({
  fraction,
  first,
  last,
  state,
  style,
  className,
  render,
  ...props
}: PartProps<"span"> & {
  fraction: number;
  first: boolean;
  last: boolean;
  state: "highlighted" | "dimmed" | "idle";
}) {
  if (fraction <= 0) return null;
  // Flex shrink pays for the minimum visible width from the larger segments.
  return renderElement(
    "span",
    {
      "data-slot": "segmented-bar-part",
      "data-highlighted": state === "highlighted" ? "" : undefined,
      className: cn(
        "min-w-2 bg-current motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out",
        first ? "rounded-s-full" : "border-s border-popover",
        last && "rounded-e-full",
        state === "dimmed" && "opacity-50",
        className,
      ),
      style: { ...style, width: `${fraction * 100}%` },
      ...props,
    },
    render,
  );
}
