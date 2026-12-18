export const dateFormats = [
  { value: "system", label: "System" },
  { value: "numeric", label: "14/02/2024" },
  { value: "short", label: "14 Feb 2024" },
  { value: "iso", label: "2024-02-14" },
] as const;
export type DateFormat = (typeof dateFormats)[number]["value"];

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Profile dates are calendar values. Passing them through Date can change the month
// in another time zone, or turn a year-only statement into an invented anniversary.
export function calendarDate(value: string, format: DateFormat) {
  const [year, month, day] = value.split("-");
  if (!month || format === "iso") return value;
  return format === "numeric"
    ? [day, month, year].filter(Boolean).join("/")
    : [day, months[Number(month) - 1], year].filter(Boolean).join(" ");
}
