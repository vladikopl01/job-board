import { z } from "zod";

export const reserveSchema = z.strictObject({
  reserve: z.int().min(0).max(100).nullable(),
});

export const usageSchema = z.object({
  exhausted: z.boolean(),
  windows: z.array(
    z.object({
      label: z.string(),
      remaining: z.number().min(0).max(100),
      minutes: z.int().positive().nullable(),
      resetsAt: z.int().nullable(),
    }),
  ),
});

export type Usage = z.infer<typeof usageSchema>;

export function windowLabel(window: Usage["windows"][number]) {
  const { minutes, label } = window;
  if (!minutes) return label + " window";
  if (minutes % 1440 === 0) return minutes / 1440 + "-day limit";
  if (minutes % 60 === 0) return minutes / 60 + "-hour limit";
  return minutes + "-minute limit";
}

export function remainingText(remaining: number) {
  return new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 2 }).format(
    remaining / 100,
  );
}
