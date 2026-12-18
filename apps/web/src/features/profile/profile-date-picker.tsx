import { CalendarDaysIcon } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import { useDateFormat } from "@/components/local-date-text";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { calendarDate } from "@/lib/dates";

function initialMonth(value: string) {
  if (value && value !== "Present") return value.length === 4 ? value + "-01" : value.slice(0, 7);
  const today = new Date();
  return String(today.getFullYear()) + "-" + String(today.getMonth() + 1).padStart(2, "0");
}

export function ProfileDatePicker({
  name,
  value,
  onChange,
  disabled,
  error,
  onKeyDown,
}: {
  name: "startDate" | "endDate";
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  error: string | undefined;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const format = useDateFormat() ?? "system";
  const label = name === "startDate" ? "Start date" : "End date";
  const id = useId();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => initialMonth(value));
  const year = month.slice(0, 4);
  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setMonth(initialMonth(value));
        setOpen(next);
      }}
    >
      <Field invalid={!!error} className="min-w-0 gap-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              name={name}
              id={id}
              disabled={disabled}
              aria-label={label}
              aria-invalid={!!error}
              aria-describedby={error ? id + "-error" : undefined}
              onKeyDown={(event) => {
                if (!open) onKeyDown(event);
              }}
            />
          }
        >
          <CalendarDaysIcon aria-hidden="true" data-icon="inline-start" />
          {calendarDate(value, format) || "Choose date"}
        </PopoverTrigger>
        <FieldError id={id + "-error"}>{error}</FieldError>
      </Field>
      <PopoverContent
        aria-label={"Choose " + label.toLowerCase()}
        variant="scrollable"
        className="w-60 max-w-(--available-width) gap-2"
      >
        <Calendar
          mode="single"
          className="w-full min-w-0"
          aria-label={label}
          month={month}
          onMonthChange={setMonth}
          value={value.length === 10 ? value : null}
          onValueChange={(date) => {
            if (typeof date === "string") choose(date);
          }}
        />
        <div className="grid grid-cols-2 gap-1">
          <Button type="button" variant="secondary" onClick={() => choose(month)}>
            Use {calendarDate(month, format)}
          </Button>
          <Button type="button" variant="secondary" onClick={() => choose(year)}>
            Use {year}
          </Button>
          {name === "endDate" && (
            <Button type="button" variant="ghost" onClick={() => choose("Present")}>
              Present
            </Button>
          )}
          {value && (
            <Button type="button" variant="muted-ghost" onClick={() => choose("")}>
              Clear date
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
