"use client";

import { Trash2 } from "lucide-react";
import { useId } from "react";
import { MAX_COLLECTION_SORTS, type CollectionSort } from "@/components/collection/query-schema";
import { Button } from "@/components/ui/button";
import { useDirection } from "@/components/ui/direction";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sortable, SortableItem, SortableOverlay } from "@/components/ui/sortable";
import { DataTableFieldPicker, type TableField } from "./data-table-field-picker";
import { DataTableRuleMenu } from "./data-table-rule-menu";

export function DataTableSortMenu({
  fields,
  sorting,
  onChange,
}: {
  fields: TableField[];
  sorting: CollectionSort[];
  onChange: (sorting: CollectionSort[]) => void;
}) {
  const dir = useDirection();
  const id = useId();
  const available = fields.filter((field) => !sorting.some((sort) => sort.id === field.id));
  const labels = fields.map((field) => field.label);
  const reset = () => onChange([]);

  return (
    <Sortable value={sorting} onValueChange={onChange} getItemValue={(item) => item.id}>
      <DataTableRuleMenu kind="sort" count={sorting.length} onDelete={reset}>
        {sorting.length > 0 && (
          <ul
            data-slot="sortable-content"
            className="-mx-1 flex max-h-75 min-h-12 flex-col gap-2 overflow-y-auto scroll-py-1 p-1"
          >
            {sorting.map((sort) => {
              const itemId = `${id}-sort-${sort.id}`;
              const label = fields.find((field) => field.id === sort.id)?.label ?? sort.id;
              const update = (next: CollectionSort) =>
                onChange(sorting.map((item) => (item.id === sort.id ? next : item)));

              return (
                <SortableItem
                  key={sort.id}
                  id={itemId}
                  value={sort.id}
                  label={`${label} sort`}
                  render={
                    <li className="grid grid-cols-[minmax(0,1fr)_5rem] items-center gap-2 @min-[18rem]/sort:grid-cols-[minmax(0,max-content)_5rem_minmax(0,1fr)_auto]" />
                  }
                >
                  <DataTableFieldPicker
                    kind="sort"
                    fields={available}
                    current={{ id: sort.id, label }}
                    labels={labels}
                    onSelect={({ id }) => update({ ...sort, id })}
                  />
                  <Select
                    value={sort.desc ? "desc" : "asc"}
                    onValueChange={(value) => {
                      if (value != null) update({ ...sort, desc: value === "desc" });
                    }}
                  >
                    <SelectTrigger aria-label={`${label} sort direction`} className="w-full">
                      <SelectValue>{sort.desc ? "Desc" : "Asc"}</SelectValue>
                    </SelectTrigger>
                    <SelectContent dir={dir} className="min-w-22">
                      <SelectGroup>
                        <SelectItem value="asc">Asc</SelectItem>
                        <SelectItem value="desc">Desc</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <Button
                    aria-controls={itemId}
                    aria-label={`Remove ${label} sort`}
                    variant="destructive"
                    size="icon"
                    className="shrink-0 @min-[18rem]/sort:justify-self-end"
                    onClick={() => onChange(sorting.filter((item) => item.id !== sort.id))}
                  >
                    <Trash2 />
                  </Button>
                </SortableItem>
              );
            })}
          </ul>
        )}
        <div className="flex w-full items-center gap-2">
          <DataTableFieldPicker
            kind="sort"
            fields={available}
            disabled={sorting.length >= MAX_COLLECTION_SORTS}
            onSelect={({ id }) => onChange([...sorting, { id, desc: false }])}
          />
          {sorting.length > 0 && (
            <Button variant="outline" onClick={reset}>
              Reset sort
            </Button>
          )}
        </div>
        <SortableOverlay>
          <div dir={dir} className="flex items-center gap-2">
            <div className="h-8 w-45 rounded-lg bg-primary/10" />
            <div className="h-8 w-24 rounded-lg bg-primary/10" />
            <div className="size-8 shrink-0 rounded-lg bg-primary/10" />
            <div className="size-8 shrink-0 rounded-lg bg-primary/10" />
          </div>
        </SortableOverlay>
      </DataTableRuleMenu>
    </Sortable>
  );
}
