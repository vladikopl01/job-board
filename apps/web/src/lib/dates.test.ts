import { expect, it } from "vitest";
import { statementFormSchema } from "@/features/profile/schemas";
import { calendarDate, dateFormats } from "./dates";

it("formats calendar values without inventing a day or month", () => {
  expect(calendarDate("2023-02", "numeric")).toBe("02/2023");
  expect(calendarDate("2023-02", "system")).toBe("Feb 2023");
  expect(calendarDate("2023-02-01", "short")).toBe("01 Feb 2023");
  expect(dateFormats.map(({ value }) => calendarDate("2024-02-29", value))).toEqual([
    "29 Feb 2024",
    "29/02/2024",
    "29 Feb 2024",
    "2024-02-29",
  ]);
  for (const { value } of dateFormats) {
    expect(calendarDate("2023", value)).toBe("2023");
    expect(calendarDate("Present", value)).toBe("Present");
  }
});

it("validates calendar dates and the order of partially known dates", () => {
  const input = {
    title: "",
    text: "Led recruiting.",
    startDate: "2024-02",
    endDate: "2024-02-29",
  };
  expect(statementFormSchema.parse(input)).toMatchObject({
    startDate: "2024-02",
    endDate: "2024-02-29",
  });
  expect(statementFormSchema.safeParse({ ...input, endDate: "2024-02-31" }).success).toBe(false);
  expect(statementFormSchema.safeParse({ ...input, endDate: "2024-01" }).success).toBe(false);
});
