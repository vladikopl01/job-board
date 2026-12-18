"use client";

import { reasoningEffort, type ModelOptions } from "@job-board/ai-codex/options";
import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { StepSlider } from "@/components/ui/slider";
import { TextTooltip } from "@/components/ui/tooltip";
import { modelsQuery, useHiddenModels } from "./models";

const effortNames = {
  none: "None",
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
};

export function ModelPicker({
  value,
  onChange,
  disabled,
}: {
  value: ModelOptions;
  onChange: (next: ModelOptions) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState<"model" | "reasoning" | null>(null);
  const hidden = useHiddenModels();
  const catalog = useQuery({ ...modelsQuery, enabled: open !== null });
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // When the catalog arrives after opening, focus is still on the loading panel.
    if (open === "reasoning" && catalog.data && panel.current === document.activeElement) {
      panel.current
        ?.querySelector<HTMLInputElement>("input[type=range]")
        ?.focus({ preventScroll: true });
    }
  }, [open, catalog.data]);
  const models = catalog.data?.models ?? [];
  const selected = models.find((m) => m.id === (value.model ?? catalog.data?.defaultModel));
  const modelName = value.model ? (selected?.name ?? value.model) : "Model";
  const effort = value.reasoning ?? (value.model && selected?.defaultEffort);
  const effortName = effort ? effortNames[effort] : "Reasoning";
  // A model can return steps in any order. Keep an explicit default position
  // only when the catalog doesn't say which level the default represents.
  const levels = reasoningEffort.options.filter((level) => selected?.efforts.includes(level));
  const stops = selected?.defaultEffort ? levels : [undefined, ...levels];
  const labels = stops.map((level) => (level ? effortNames[level] : "Default"));
  const index = Math.max(0, stops.indexOf(value.reasoning ?? selected?.defaultEffort ?? undefined));
  const reset = selected?.defaultEffort
    ? "Use default (" + effortNames[selected.defaultEffort] + ")"
    : "Use model default";
  return (
    <>
      <DropdownMenu
        open={open === "model"}
        onOpenChange={(shown) => setOpen(shown ? "model" : null)}
      >
        <DropdownMenuTrigger
          disabled={disabled}
          render={<Button type="button" variant="muted-ghost" />}
          aria-label={"Model, " + (value.model ? modelName : "default")}
        >
          <span className="max-w-32 truncate">{modelName}</span>
          <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" className="w-52" aria-label="Model">
          <DropdownMenuRadioGroup
            value={value.model ?? ""}
            onValueChange={(id) => {
              if (id !== (value.model ?? "")) onChange(id ? { model: id } : {});
            }}
          >
            <DropdownMenuRadioItem closeOnSelect value="">
              {catalog.data?.defaultModel && !hidden.has(catalog.data.defaultModel)
                ? "Default (" + catalog.data.defaultModel + ")"
                : "Codex default"}
            </DropdownMenuRadioItem>
            {models
              .filter((m) => !hidden.has(m.id))
              .map((m) => (
                <DropdownMenuRadioItem closeOnSelect key={m.id} value={m.id}>
                  <span className="truncate">{m.name}</span>
                </DropdownMenuRadioItem>
              ))}
          </DropdownMenuRadioGroup>
          {!catalog.data &&
            (catalog.isError ? (
              <DropdownMenuItem closeOnSelect={false} onClick={() => void catalog.refetch()}>
                Retry loading models
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem disabled>Loading models…</DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover
        open={open === "reasoning"}
        onOpenChange={(shown) => setOpen(shown ? "reasoning" : null)}
      >
        <PopoverTrigger
          disabled={disabled}
          render={<Button type="button" variant="muted-ghost" />}
          aria-label={"Reasoning, " + (effort ? effortName : "default")}
        >
          {effortName}
          <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
        </PopoverTrigger>
        <PopoverContent
          ref={panel}
          side="top"
          initialFocus="input[type=range]"
          className="w-60 max-w-(--available-width) gap-0"
        >
          <div className="flex h-7 items-center gap-1">
            <PopoverTitle className="me-auto">Reasoning</PopoverTitle>
            {catalog.data && levels.length > 0 && (
              <>
                <span className="text-muted-foreground">{labels[index]}</span>
                <TextTooltip text={reset}>
                  <Button
                    type="button"
                    variant="muted-ghost"
                    size="icon"
                    aria-label={reset}
                    disabled={disabled || !value.reasoning}
                    onClick={() => onChange({ model: value.model })}
                  >
                    <RotateCcwIcon aria-hidden="true" />
                  </Button>
                </TextTooltip>
              </>
            )}
          </div>
          {!catalog.data ? (
            catalog.isError ? (
              <Button
                variant="outline"
                type="button"
                disabled={catalog.isFetching}
                onClick={() => void catalog.refetch()}
              >
                Retry loading models
              </Button>
            ) : (
              <div aria-busy="true">
                <span className="sr-only">Loading reasoning levels…</span>
                <div className="flex h-7 items-center">
                  <Skeleton variant="round" className="h-1 w-full" />
                </div>
                <div className="flex h-4 items-center justify-between">
                  <Skeleton className="h-3 w-6" />
                  <Skeleton className="h-3 w-6" />
                </div>
              </div>
            )
          ) : stops.length > 1 ? (
            <>
              <StepSlider
                label="Reasoning"
                steps={labels}
                value={index}
                disabled={disabled}
                onValueChange={(position) =>
                  onChange({ model: value.model, reasoning: stops[position] })
                }
              />
              <div
                className="flex h-4 items-center justify-between text-muted-foreground"
                aria-hidden="true"
              >
                <span>{labels[0]}</span>
                <span>{labels.at(-1)}</span>
              </div>
            </>
          ) : (
            <span className="text-muted-foreground">No other levels available</span>
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}
