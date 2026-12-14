"use client";

import type { Ref } from "react";
import { ChevronDown, ChevronsUpDown } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Faceted,
  FacetedContent,
  FacetedEmpty,
  FacetedInput,
  FacetedItem,
  FacetedItemIndicator,
  FacetedList,
  FacetedTrigger,
} from "@/components/ui/faceted";

export type TableField = { id: string; label: string };

export function DataTableFieldPicker<T extends TableField>({
  kind,
  fields,
  current,
  labels,
  disabled,
  onSelect,
  ref,
}: {
  kind: "filter" | "sort";
  fields: T[];
  current?: TableField;
  labels?: string[];
  disabled?: boolean;
  onSelect: (field: T) => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Faceted
      value={current?.id ?? null}
      disabled={disabled || fields.length === 0}
      onValueChange={(id) => {
        const field = fields.find((field) => field.id === id);
        if (field) onSelect(field);
      }}
    >
      {current ? (
        <FacetedTrigger
          render={
            <Button
              aria-label={kind === "filter" ? "Filter field" : "Sort field"}
              variant="outline"
              className={cn(
                "w-full min-w-0",
                kind === "filter" && "col-span-3 @min-[32rem]/filter:col-span-1",
              )}
            />
          }
        >
          <span className="grid min-w-0 text-start">
            {[...new Set(labels ?? fields.map((item) => item.label))].map((label) => (
              <span key={label} aria-hidden="true" className="invisible col-start-1 row-start-1">
                {label}
              </span>
            ))}
            <span className="col-start-1 row-start-1 truncate">{current.label}</span>
          </span>
          <ChevronsUpDown aria-hidden="true" className="opacity-50" />
        </FacetedTrigger>
      ) : (
        <FacetedTrigger render={<Button ref={ref} />}>
          Add {kind}
          <ChevronDown aria-hidden="true" data-icon="inline-end" />
        </FacetedTrigger>
      )}
      <FacetedContent className={current ? "w-40" : "w-64"}>
        <FacetedInput aria-label={`Search ${kind} fields`} placeholder="Search fields…" />
        <FacetedEmpty>No fields found.</FacetedEmpty>
        <FacetedList>
          {fields.map((field) => (
            <FacetedItem key={field.id} value={field.id} label={field.label}>
              {current ? (
                <>
                  <span className="truncate">{field.label}</span>
                  <FacetedItemIndicator />
                </>
              ) : (
                field.label
              )}
            </FacetedItem>
          ))}
        </FacetedList>
      </FacetedContent>
    </Faceted>
  );
}
