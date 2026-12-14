import type { CollectionFilterItem } from "@/components/collection/query-schema";

export function matchesFilter(
  cellValue: string,
  { operator, value }: Pick<CollectionFilterItem, "operator" | "variant" | "value">,
): boolean {
  switch (operator) {
    case "iLike":
      return typeof value === "string" && cellValue.toLowerCase().includes(value.toLowerCase());
    case "notILike":
      return typeof value === "string" && !cellValue.toLowerCase().includes(value.toLowerCase());
    case "eq":
      return cellValue === value;
    case "ne":
      return cellValue !== value;
    case "inArray":
      return Array.isArray(value) && value.includes(cellValue);
    case "notInArray":
      return Array.isArray(value) && !value.includes(cellValue);
    case "isEmpty":
      return cellValue === "";
    case "isNotEmpty":
      return cellValue !== "";
  }
}
