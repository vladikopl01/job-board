"use client";

import { InfoIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function InfoTip({ label, children }: { label: string; children: string }) {
  return (
    <Tooltip toggleable type="description">
      <TooltipTrigger
        render={<Button type="button" variant="muted-ghost" size="icon" aria-label={label} />}
      >
        <InfoIcon aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}
