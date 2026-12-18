"use client";

import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";

export function StepSlider({
  label,
  steps,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  steps: string[];
  value: number;
  onValueChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <Slider
      data-slot="slider"
      className="w-full"
      min={0}
      max={steps.length - 1}
      step={1}
      format={(index) => steps[index] ?? ""}
      value={value}
      onValueChange={onValueChange}
      disabled={disabled ?? false}
    >
      <SliderControl className="relative flex h-7 w-full cursor-pointer touch-none items-center px-1.5 select-none data-disabled:cursor-default data-disabled:opacity-50">
        <SliderTrack className="relative h-1 w-full grow rounded-md bg-muted select-none">
          <SliderIndicator className="h-full rounded-md bg-primary select-none" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -inset-x-px flex items-center justify-between"
          >
            {steps.map((step) => (
              <span key={step} className="size-0.5 rounded-full bg-background" />
            ))}
          </div>
          <SliderThumb
            aria-label={label}
            className="block size-3 shrink-0 rounded-md border border-ring bg-white ring-ring/30 transition-[color,box-shadow] select-none after:absolute after:-inset-2 hover:ring-2 active:ring-2 has-focus-visible:ring-2 data-disabled:pointer-events-none"
          />
        </SliderTrack>
      </SliderControl>
    </Slider>
  );
}
