"use client";

import type { Ref } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Faceted,
  FacetedContent,
  FacetedEmpty,
  FacetedInput,
  FacetedItem,
  FacetedList,
  FacetedTrigger,
} from "@/components/ui/faceted";

export function DataTableFieldLabel({ label, labels }: { label: string; labels: string[] }) {
  return (
    <span className="grid min-w-0 text-start">
      {[...new Set(labels)].map((item) => (
        <span key={item} aria-hidden="true" className="invisible col-start-1 row-start-1">
          {item}
        </span>
      ))}
      <span className="col-start-1 row-start-1 truncate">{label}</span>
    </span>
  );
}

export function DataTableFieldPicker({
  kind,
  fields,
  disabled,
  onSelect,
  ref,
}: {
  kind: "filter" | "sort";
  fields: { id: string; label: string }[];
  disabled?: boolean;
  onSelect: (id: string) => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Faceted
      value={null}
      disabled={disabled || fields.length === 0}
      onValueChange={(id) => {
        if (typeof id === "string") onSelect(id);
      }}
    >
      <FacetedTrigger render={<Button ref={ref} />}>
        Add {kind}
        <ChevronDown aria-hidden="true" data-icon="inline-end" />
      </FacetedTrigger>
      <FacetedContent className="w-64">
        <FacetedInput aria-label={`Search ${kind} fields`} placeholder="Search fields…" />
        <FacetedEmpty>No fields found.</FacetedEmpty>
        <FacetedList>
          {fields.map((field) => (
            <FacetedItem key={field.id} value={field.id} label={field.label}>
              {field.label}
            </FacetedItem>
          ))}
        </FacetedList>
      </FacetedContent>
    </Faceted>
  );
}
