import { z } from "zod";
import {
  getFilterOperators,
  getIsMultiSelectOperator,
  getIsValuelessOperator,
} from "@/lib/data-table-utils";

export const MAX_COLLECTION_FILTER_OPTIONS = 20;

export const collectionFilterSchema = z
  .strictObject({
    id: z.string().min(1).max(50),
    filterId: z.string().min(1).max(80),
    variant: z.enum(["text", "select"]),
    operator: z.enum([
      "iLike",
      "notILike",
      "eq",
      "ne",
      "inArray",
      "notInArray",
      "isEmpty",
      "isNotEmpty",
    ]),
    value: z.union([
      z.string().max(200),
      z.array(z.string().max(200)).max(MAX_COLLECTION_FILTER_OPTIONS),
    ]),
    disabled: z.boolean().optional(),
  })
  .transform((filter) => {
    const { variant, operator, value } = filter;
    if (variant !== "select" || !Array.isArray(value)) return filter;
    if (getIsValuelessOperator(operator)) return { ...filter, value: "" };
    if (operator !== "eq" && operator !== "ne") return filter;

    // Older URLs encoded multiple options with the equality operators.
    if (value.length <= 1) return { ...filter, value: value[0] ?? "" };
    const listOperator: "inArray" | "notInArray" = operator === "eq" ? "inArray" : "notInArray";
    return { ...filter, operator: listOperator };
  })
  .refine(
    ({ variant, operator, value }) =>
      getFilterOperators(variant).some((option) => option.value === operator) &&
      getIsMultiSelectOperator(operator) === Array.isArray(value),
    "Unsupported filter operator or value.",
  );
export const collectionFiltersSchema = z
  .array(collectionFilterSchema)
  .max(12)
  .refine(
    (filters) => new Set(filters.map((filter) => filter.filterId)).size === filters.length,
    "Filter identifiers must be unique.",
  );
export const collectionSortsSchema = z
  .array(
    z.strictObject({
      id: z.string().min(1).max(50),
      desc: z.boolean(),
    }),
  )
  .max(5)
  .refine(
    (sorts) => new Set(sorts.map((sort) => sort.id)).size === sorts.length,
    "Sort fields must be unique.",
  );
export const joinOperatorSchema = z.enum(["and", "or"]);
export type CollectionFilterItem = z.infer<typeof collectionFilterSchema>;
export type CollectionSort = z.infer<typeof collectionSortsSchema>[number];

export function jsonQuery<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }, schema);
}

export function isActiveFilter(filter: CollectionFilterItem) {
  return (
    !filter.disabled &&
    (getIsValuelessOperator(filter.operator) ||
      (Array.isArray(filter.value) ? filter.value.some(Boolean) : Boolean(filter.value)))
  );
}

export function getSingleIncludedOption(filters: CollectionFilterItem[], id: string) {
  const filter = filters.find(
    (item) =>
      item.id === id &&
      (item.operator === "eq" || item.operator === "inArray") &&
      (!Array.isArray(item.value) || item.value.length === 1) &&
      isActiveFilter(item),
  );
  return Array.isArray(filter?.value) ? filter.value[0] : filter?.value;
}

export function filtersFor(fields: Record<string, "text" | "select">) {
  return collectionFiltersSchema.refine(
    (filters) => filters.every((filter) => fields[filter.id] === filter.variant),
    "Unsupported filter field.",
  );
}

export function sortsFor(fields: string[]) {
  return collectionSortsSchema.refine(
    (sorts) => sorts.every((sort) => fields.includes(sort.id)),
    "Unsupported sort field.",
  );
}
