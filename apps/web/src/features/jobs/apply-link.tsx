import { SendIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { TextTooltip } from "@/components/ui/tooltip";
import type { JobListItem } from "./schemas";

export function ApplyLink({
  applyUrl,
  iconOnly = false,
  variant = "outline",
}: Pick<JobListItem, "applyUrl"> & { iconOnly?: boolean; variant?: "default" | "outline" }) {
  return (
    <TextTooltip text={iconOnly ? "Apply" : undefined}>
      <a
        href={applyUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Apply (opens in a new tab)"
        className={buttonVariants({ variant, size: iconOnly ? "icon" : "default" })}
      >
        <SendIcon aria-hidden="true" data-icon={iconOnly ? undefined : "inline-start"} />
        {iconOnly ? null : "Apply"}
      </a>
    </TextTooltip>
  );
}
