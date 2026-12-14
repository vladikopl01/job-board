// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Calendar } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

function DatePicker({
  range,
  onChange,
}: {
  range: boolean;
  onChange: (value: string | string[] | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>Created date</PopoverTrigger>
      <PopoverContent aria-label="Select date" variant="flush">
        <Calendar
          aria-label={range ? "Select date range" : "Select date"}
          mode={range ? "range" : "single"}
          deselectable={!range}
          onValueChange={(value) => {
            onChange(value);
            if (!range) setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

afterEach(cleanup);

it("uses month navigation and keyboard selection while storing ISO dates and ranges", async () => {
  const onChange = vi.fn<(value: string | string[] | null) => void>();
  const view = render(<DatePicker range={false} onChange={onChange} />);
  const user = userEvent.setup();
  const year = String(new Date().getFullYear() - 1);
  const calendarTrigger = () => screen.getByRole("button", { name: "Created date" });
  const calendarDay = (day: number) =>
    within(screen.getByRole("grid")).getByRole("gridcell", {
      name: new RegExp(`March ${day}, ${year}`, "u"),
    });

  async function openMarch() {
    await user.click(calendarTrigger());
    await user.selectOptions(screen.getByRole("combobox", { name: "Year" }), year);
    await user.selectOptions(screen.getByRole("combobox", { name: "Month" }), "2");
    await user.click(screen.getByRole("button", { name: "Next month" }));
  }

  await openMarch();
  calendarDay(15).focus();
  await user.keyboard("{ArrowRight}{Enter}");
  expect(onChange).toHaveBeenCalledExactlyOnceWith(`${year}-03-16`);
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();

  view.rerender(<DatePicker range onChange={onChange} />);
  await openMarch();
  await user.click(calendarDay(20));
  await user.keyboard("{Escape}");
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(calendarDay(20)).toBeInTheDocument();
  await user.click(calendarDay(20));
  await user.click(calendarDay(10));
  expect(onChange).toHaveBeenLastCalledWith([`${year}-03-10`, `${year}-03-20`]);
  expect(calendarDay(15)).toHaveAttribute("aria-selected", "true");
});
