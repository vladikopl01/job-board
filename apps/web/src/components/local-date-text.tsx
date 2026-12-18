"use client";

import { browserPreference } from "@/hooks/use-browser-preference";
import { calendarDate, dateFormats, type DateFormat } from "@/lib/dates";

const preference = browserPreference("job-board:date-format:v1");

export function setDateFormat(format: DateFormat) {
  preference.set(format);
}

export function useDateFormat() {
  const value = preference.useValue();
  return value === null
    ? null
    : (dateFormats.find((item) => item.value === value)?.value ?? "system");
}

export function LocalDateText({
  value,
  dateOnly = false,
  medium = false,
}: {
  value: string | number;
  dateOnly?: boolean;
  medium?: boolean;
}) {
  const format = useDateFormat();
  const date = new Date(value);
  if (!format || format === "system") {
    // Hydrate with the server's locale and time zone before reading the browser defaults.
    const options: Intl.DateTimeFormatOptions = {
      ...(!format && { timeZone: "UTC" }),
      ...(medium && { dateStyle: "medium", ...(!dateOnly && { timeStyle: "short" }) }),
    };
    const locale = format ? undefined : "en-US";
    return dateOnly
      ? date.toLocaleDateString(locale, options)
      : date.toLocaleString(locale, options);
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  const calendar = calendarDate(
    [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-"),
    format,
  );
  return dateOnly
    ? calendar
    : calendar +
        ", " +
        date.toLocaleTimeString(undefined, { timeStyle: medium ? "short" : "medium" });
}
