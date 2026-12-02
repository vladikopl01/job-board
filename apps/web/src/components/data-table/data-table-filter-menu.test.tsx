// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { useTable, type ColumnDef } from "@tanstack/react-table";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";

import { dataTableFeatures, type DataTableFeatures } from "@/lib/data-table-features";
import { DataTableFilterMenu } from "./data-table-filter-menu";

const rows = [{ created: "2025-03-15" }];
const columns: ColumnDef<DataTableFeatures, (typeof rows)[number]>[] = [
  {
    accessorKey: "created",
    meta: { label: "Created", variant: "date" },
    enableColumnFilter: true,
  },
];

function DateFilters() {
  const table = useTable({
    features: dataTableFeatures,
    data: rows,
    columns,
    manualFiltering: true,
  });

  return (
    <>
      <DataTableFilterMenu table={table} />
      <table.Subscribe selector={(state) => state.columnFilters}>
        {(filters) => <output aria-label="Date filter values">{JSON.stringify(filters)}</output>}
      </table.Subscribe>
    </>
  );
}

afterEach(cleanup);

it("uses month navigation and keyboard selection while storing ISO dates and ranges", async () => {
  render(<DateFilters />);
  const user = userEvent.setup();
  const year = String(new Date().getFullYear() - 1);
  const filters = () => JSON.parse(screen.getByLabelText("Date filter values").textContent ?? "[]");
  const calendarTrigger = () => screen.getByRole("button", { name: "Created date filter" });
  const calendarDay = (day: number) =>
    within(screen.getByRole("grid")).getByRole("gridcell", {
      name: new RegExp(`March ${day}, ${year}`, "u"),
    });

  await user.click(screen.getByRole("button", { name: "Filter" }));
  await user.click(screen.getByRole("button", { name: "Add filter" }));
  await user.click(screen.getByRole("option", { name: "Created" }));
  await user.click(calendarTrigger());
  await user.selectOptions(screen.getByRole("combobox", { name: "Year" }), year);
  await user.selectOptions(screen.getByRole("combobox", { name: "Month" }), "2");
  await user.click(screen.getByRole("button", { name: "Next month" }));
  calendarDay(15).focus();
  await user.keyboard("{ArrowRight}{Enter}");
  expect(filters()[0]).toMatchObject({ operator: "eq", value: `${year}-03-16` });
  expect(screen.queryByRole("grid")).not.toBeInTheDocument();

  await user.click(screen.getByRole("combobox", { name: "Created filter operator" }));
  await user.click(screen.getByRole("option", { name: /between/iu }));
  await user.click(calendarTrigger());
  await user.click(calendarDay(20));
  await user.click(calendarDay(10));
  expect(filters()[0]).toMatchObject({
    operator: "isBetween",
    value: [`${year}-03-10`, `${year}-03-20`],
  });
  expect(calendarDay(15)).toHaveAttribute("aria-selected", "true");
});
