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
} from "@ui-sdk/react/calendar";
import { cn } from "cn";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";

const navigationClassName = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "size-6 border-0 p-0 shadow-none",
);
const selectClassName =
  "appearance-none rounded-md border-0 bg-transparent py-0 ps-1 pe-5 text-sm font-medium shadow-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";

function Calendar({ className, ...props }: ComponentProps<typeof CalendarPrimitive>) {
  const [year] = useState(() => new Date().getFullYear());

  return (
    <CalendarPrimitive
      min={`${year - 100}-01-01`}
      max={`${year}-12-31`}
      showOutsideDays
      monthFormat="short"
      className={cn(
        "flex w-fit flex-col gap-3 border-0 bg-transparent p-3 text-foreground",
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
              className="pointer-events-none absolute end-1 size-3.5 text-muted-foreground"
            />
          </span>
          <span className="relative flex items-center">
            <CalendarYearSelect className={selectClassName} />
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute end-1 size-3.5 text-muted-foreground"
            />
          </span>
        </div>
        <CalendarNext className={navigationClassName}>
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </CalendarNext>
      </div>
      <CalendarGrid>
        <CalendarWeekdays>
          {(index) => (
            <CalendarWeekday
              key={index}
              index={index}
              className="size-6 text-(length:--calendar-label-size) font-normal text-muted-foreground select-none"
            />
          )}
        </CalendarWeekdays>
        <CalendarWeeks>
          {({ date }) => (
            <CalendarDay
              key={date}
              value={date}
              className="size-6 rounded-md text-xs/none focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-today:bg-muted data-today:no-underline data-selected:bg-primary data-selected:text-primary-foreground data-range-middle:rounded-none data-range-middle:bg-muted data-range-middle:text-foreground"
            />
          )}
        </CalendarWeeks>
      </CalendarGrid>
    </CalendarPrimitive>
  );
}

export { Calendar };
