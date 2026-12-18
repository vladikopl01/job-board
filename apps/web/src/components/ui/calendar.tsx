"use client";

import {
  Calendar as CalendarPrimitive,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarMonthSelect,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  CalendarYearSelect,
  type CalendarDayState,
} from "@ui-sdk/react/calendar";
import { cn } from "cn";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";

const navigationClassName = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "size-6 p-0 aria-disabled:opacity-50",
);
const selectClassName =
  "appearance-none rounded-md pe-4.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_option]:bg-popover";
const dayClassName =
  "group/day relative isolate size-6 p-0 text-center outline-hidden select-none focus-visible:z-10 data-disabled:text-muted-foreground data-disabled:opacity-50 data-outside:text-muted-foreground after:pointer-events-none after:absolute after:inset-y-0 after:w-4 data-range-start:not-data-range-end:after:end-0 data-range-start:not-data-range-end:after:bg-muted data-range-end:not-data-range-start:after:start-0 data-range-end:not-data-range-start:after:bg-muted";

function Calendar({
  className,
  weekdayFormat,
  ...props
}: ComponentProps<typeof CalendarPrimitive>) {
  const [year] = useState(() => new Date().getFullYear());

  return (
    <CalendarPrimitive
      min={`${year - 100}-01-01`}
      max={`${year}-12-31`}
      showOutsideDays
      monthFormat="short"
      weekdayFormat={weekdayFormat ?? "short"}
      className={cn(
        "flex w-fit flex-col gap-4 bg-background p-3 in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent in-data-[slot=popover-content]:p-0",
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-1">
        <CalendarPrevious className={navigationClassName}>
          <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        </CalendarPrevious>
        <CalendarHeading className="sr-only" />
        <div className="flex items-center gap-1.5">
          <span className="relative flex items-center">
            <CalendarMonthSelect className={selectClassName} />
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute end-0 size-3.5 text-muted-foreground"
            />
          </span>
          <span className="relative flex items-center">
            <CalendarYearSelect className={selectClassName} />
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute end-0 size-3.5 text-muted-foreground"
            />
          </span>
        </div>
        <CalendarNext className={navigationClassName}>
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </CalendarNext>
      </div>
      <CalendarGrid className="-my-2 w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-2">
        <CalendarWeekdays>
          {(index) => (
            <CalendarWeekday
              key={index}
              index={index}
              className="w-6 p-0 text-(length:--calendar-label-size) font-normal text-muted-foreground select-none"
            >
              {({ label }) => (weekdayFormat ? label : Array.from(label).slice(0, 2).join(""))}
            </CalendarWeekday>
          )}
        </CalendarWeekdays>
        <CalendarWeeks>
          {({ date }) => (
            <CalendarDay key={date} value={date} className={dayClassName}>
              {(day) => <CalendarDayLabel {...day} />}
            </CalendarDay>
          )}
        </CalendarWeeks>
      </CalendarGrid>
    </CalendarPrimitive>
  );
}

function CalendarDayLabel({
  label,
  today,
  selected,
  rangeStart,
  rangeEnd,
  inRange,
  disabled,
}: CalendarDayState) {
  const rangeMiddle = inRange && !rangeStart && !rangeEnd;
  const active = selected || inRange || rangeStart || rangeEnd;

  return (
    <span
      className={cn(
        "relative z-10 mx-auto grid size-6 place-items-center rounded-md text-xs/none font-normal transition-all group-focus-visible/day:ring-3 group-focus-visible/day:ring-ring/50",
        !active &&
          !disabled &&
          "group-hover/day:bg-muted group-hover/day:text-foreground dark:group-hover/day:bg-muted/50",
        today && !active && "bg-muted text-foreground",
        rangeMiddle && "rounded-none bg-muted text-foreground",
        active && !rangeMiddle && "bg-primary text-primary-foreground",
      )}
    >
      {label}
    </span>
  );
}

export { Calendar };
