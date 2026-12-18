"use client";

import { ChevronDown, Power, PowerOff, Trash2 } from "lucide-react";
import { useId, useRef } from "react";
import {
  type CollectionFilterItem,
  type CollectionQuery,
  filterOperators,
  isMultiSelectOperator,
  isValuelessOperator,
  joinOperatorSchema,
  MAX_COLLECTION_FILTERS,
  MAX_COLLECTION_FILTER_OPTIONS,
  MAX_FILTER_VALUE_LENGTH,
} from "@/components/collection/query-schema";
import { Button } from "@/components/ui/button";
import { useDirection } from "@/components/ui/direction";
import {
  Faceted,
  FacetedBadge,
  FacetedContent,
  FacetedEmpty,
  FacetedInput,
  FacetedItem,
  FacetedItemIndicator,
  FacetedList,
  FacetedTrigger,
} from "@/components/ui/faceted";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sortable, SortableItem, SortableOverlay } from "@/components/ui/sortable";
import type { DataTableColumnMeta } from "@/lib/data-table-features";
import { DataTableFieldPicker } from "./data-table-field-picker";
import { DataTableRuleMenu } from "./data-table-rule-menu";

type FilterField = DataTableColumnMeta & { id: string };
type Operator = CollectionFilterItem["operator"];
type Join = CollectionQuery["join"];

const operatorLabels = {
  iLike: "Contains",
  notILike: "Does not contain",
  eq: "Is",
  ne: "Is not",
  inArray: "Is any of",
  notInArray: "Is none of",
  isEmpty: "Is empty",
  isNotEmpty: "Is not empty",
} satisfies Record<Operator, string>;

function defaultFilter(field: FilterField) {
  const variant = field.variant ?? "text";
  return { id: field.id, variant, operator: filterOperators[variant][0], value: "" };
}

function valueForOperator(operator: Operator, value: CollectionFilterItem["value"]) {
  if (isValuelessOperator(operator)) return "";
  if (isMultiSelectOperator(operator)) {
    if (Array.isArray(value)) return value;
    return value ? [value] : [];
  }
  return Array.isArray(value) ? (value.find(Boolean) ?? "") : value;
}

export function DataTableFilterMenu({
  filters,
  fields,
  join,
  onChange,
  triggerId,
}: {
  fields: FilterField[];
  filters: CollectionFilterItem[];
  join: Join;
  onChange: (filters: CollectionFilterItem[], join: Join) => void;
  triggerId?: string | undefined;
}) {
  const dir = useDirection();
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const [firstEnabled, secondEnabled] = filters.filter((filter) => !filter.disabled);

  function remove(filterId: string) {
    onChange(
      filters.filter((filter) => filter.filterId !== filterId),
      join,
    );
    addButtonRef.current?.focus();
  }

  return (
    <Sortable
      value={filters}
      onValueChange={(next) => onChange(next, join)}
      getItemValue={(item) => item.filterId}
    >
      <DataTableRuleMenu
        kind="filter"
        triggerId={triggerId}
        count={filters.length}
        onDelete={() => onChange(filters.slice(0, -1), join)}
      >
        {filters.length > 0 && (
          <ul
            data-slot="sortable-content"
            className="-mx-1 flex max-h-[min(28rem,60dvh)] min-h-12 auto-rows-max flex-col gap-x-2 gap-y-3 overflow-y-auto scroll-py-1 p-1 @min-[32rem]/filter:grid @min-[32rem]/filter:grid-cols-[4rem_max-content_max-content_minmax(0,1fr)_repeat(3,auto)]"
          >
            {filters.map((filter, index) => (
              <FilterRule
                key={filter.filterId}
                filter={filter}
                fields={fields}
                join={join}
                firstCondition={filter === firstEnabled || (!firstEnabled && index === 0)}
                showJoinControl={filter === secondEnabled}
                onJoinChange={(next) => onChange(filters, next)}
                onUpdate={(updates) =>
                  onChange(
                    filters.map((item) =>
                      item.filterId === filter.filterId ? { ...item, ...updates } : item,
                    ),
                    join,
                  )
                }
                onRemove={() => remove(filter.filterId)}
              />
            ))}
          </ul>
        )}
        <div className="flex w-full items-center gap-2">
          <DataTableFieldPicker
            ref={addButtonRef}
            kind="filter"
            fields={fields}
            disabled={filters.length >= MAX_COLLECTION_FILTERS}
            onSelect={(field) =>
              onChange(
                [...filters, { ...defaultFilter(field), filterId: crypto.randomUUID() }],
                join,
              )
            }
          />
          {filters.length > 0 && (
            <Button variant="outline" onClick={() => onChange([], "and")}>
              Reset filters
            </Button>
          )}
        </div>
        <SortableOverlay>
          <div
            dir={dir}
            className="grid size-full grid-cols-[minmax(4.5rem,auto)_8rem_8rem_minmax(10rem,1fr)_auto_auto] items-center gap-2"
          >
            <div className="h-8 rounded-lg bg-primary/10" />
            <div className="h-8 rounded-lg bg-primary/10" />
            <div className="h-8 rounded-lg bg-primary/10" />
            <div className="h-8 rounded-lg bg-primary/10" />
            <div className="size-8 rounded-lg bg-primary/10" />
            <div className="size-8 rounded-lg bg-primary/10" />
          </div>
        </SortableOverlay>
      </DataTableRuleMenu>
    </Sortable>
  );
}

function FilterRule({
  filter,
  fields,
  join,
  firstCondition,
  showJoinControl,
  onJoinChange,
  onUpdate,
  onRemove,
}: {
  filter: CollectionFilterItem;
  fields: FilterField[];
  join: Join;
  firstCondition: boolean;
  showJoinControl: boolean;
  onJoinChange: (join: Join) => void;
  onUpdate: (updates: Partial<Omit<CollectionFilterItem, "filterId">>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const dir = useDirection();
  const field = fields.find((field) => field.id === filter.id);
  if (!field) return null;
  const { label } = field;
  const operators = filterOperators[filter.variant];

  return (
    <SortableItem
      id={id}
      value={filter.filterId}
      label={`${label} filter`}
      render={
        <li
          data-disabled={filter.disabled || undefined}
          className="group/filter-rule grid grid-cols-6 items-center gap-2 rounded-lg border p-2 @min-[32rem]/filter:col-span-full @min-[32rem]/filter:grid-cols-subgrid @min-[32rem]/filter:border-0 @min-[32rem]/filter:p-0"
        />
      }
    >
      <div className="col-span-full text-start @min-[32rem]/filter:col-span-1">
        {showJoinControl ? (
          <Select
            value={join}
            onValueChange={(value) => {
              if (value) onJoinChange(value);
            }}
          >
            <SelectTrigger aria-label="Select join operator" className="w-16">
              <SelectValue placeholder={join} />
            </SelectTrigger>
            <SelectContent dir={dir} className="w-max min-w-22">
              <SelectGroup>
                {joinOperatorSchema.options.map((value) => (
                  <SelectItem key={value} value={value} indicatorSpace="wide">
                    {value}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        ) : (
          <span className="text-xs text-muted-foreground group-data-disabled/filter-rule:opacity-50">
            {firstCondition ? "Where" : join}
          </span>
        )}
      </div>
      <DataTableFieldPicker
        kind="filter"
        fields={fields}
        current={field}
        disabled={filter.disabled === true}
        onSelect={(field) => onUpdate(defaultFilter(field))}
      />
      <Select
        disabled={filter.disabled === true}
        value={filter.operator}
        onValueChange={(operator) => {
          if (operator) onUpdate({ operator, value: valueForOperator(operator, filter.value) });
        }}
      >
        <SelectTrigger
          aria-label={`${label} filter operator`}
          className="col-span-3 w-full min-w-0 @min-[32rem]/filter:col-span-1"
        >
          <span className="grid min-w-0 text-left lowercase">
            {/* Reserve the widest option without shifting on selection. */}
            {operators.map((operator) => (
              <span key={operator} aria-hidden="true" className="invisible col-start-1 row-start-1">
                {operatorLabels[operator]}
              </span>
            ))}
            <SelectValue truncate className="col-start-1 row-start-1">
              {operatorLabels[filter.operator]}
            </SelectValue>
          </span>
        </SelectTrigger>
        <SelectContent dir={dir} className="w-max min-w-(--anchor-width) max-w-(--available-width)">
          <SelectGroup>
            {operators.map((operator) => (
              <SelectItem key={operator} value={operator} lowercase>
                {operatorLabels[operator]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <div className="col-span-full w-full min-w-0 @min-[32rem]/filter:col-span-1">
        {isValuelessOperator(filter.operator) ? (
          <output
            aria-label={`${label} filter is ${filter.operator === "isEmpty" ? "empty" : "not empty"}`}
            aria-live="polite"
            className="h-8 w-full rounded-lg border border-dashed border-input bg-transparent group-data-disabled/filter-rule:opacity-50 dark:bg-input/30"
          />
        ) : field.variant === "select" ? (
          <SelectFilterValue
            field={field}
            filter={filter}
            onChange={(value) => onUpdate({ value })}
          />
        ) : (
          <Input
            type="text"
            aria-label={`${label} filter value`}
            disabled={filter.disabled === true}
            placeholder="Enter a value..."
            maxLength={MAX_FILTER_VALUE_LENGTH}
            value={typeof filter.value === "string" ? filter.value : ""}
            onValueChange={(value) => onUpdate({ value })}
          />
        )}
      </div>
      <Button
        aria-label={`${filter.disabled ? "Enable" : "Disable"} ${label} filter`}
        aria-pressed={!filter.disabled}
        variant={filter.disabled ? "outline" : "secondary"}
        size="icon"
        className="col-start-4 justify-self-end @min-[32rem]/filter:col-start-auto"
        onClick={() => onUpdate({ disabled: !filter.disabled })}
      >
        {filter.disabled ? <PowerOff aria-hidden="true" /> : <Power aria-hidden="true" />}
      </Button>
      <Button
        aria-controls={id}
        aria-label={`Remove ${label} filter`}
        variant="destructive"
        size="icon"
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </SortableItem>
  );
}

function SelectFilterValue({
  field: { label, options, renderOption = (option) => option.label },
  filter,
  onChange,
}: {
  field: Extract<FilterField, { variant: "select" }>;
  filter: CollectionFilterItem;
  onChange: (value: string | string[]) => void;
}) {
  const dir = useDirection();
  const selectionId = useId();
  const multiple = isMultiSelectOperator(filter.operator);
  const { value } = filter;
  const selectedIds = Array.isArray(value) ? value : value ? [value] : [];
  const selected = selectedIds.map(
    (id) => options.find((option) => option.value === id) ?? { value: id, label: id },
  );

  return (
    <Faceted
      value={value || null}
      onValueChange={(next) => onChange(next ?? (multiple ? [] : ""))}
      disabled={filter.disabled === true}
      multiple={multiple}
      maxSelected={MAX_COLLECTION_FILTER_OPTIONS}
      deselectable={!multiple}
    >
      <FacetedTrigger
        variant="field"
        aria-label={`${label} filter value${multiple ? "s" : ""}`}
        aria-describedby={selectionId}
      >
        <span id={selectionId} className="flex min-w-0 flex-wrap gap-1 text-start">
          {selected.length === 0 ? (
            <span className="whitespace-normal text-muted-foreground">
              {`Select option${multiple ? "s" : ""}…`}
            </span>
          ) : multiple ? (
            selected.map((item) => (
              <FacetedBadge key={item.value}>{renderOption(item)}</FacetedBadge>
            ))
          ) : (
            <span className="wrap-anywhere whitespace-normal">
              {selected[0] && renderOption(selected[0])}
            </span>
          )}
        </span>
        <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
      </FacetedTrigger>
      <FacetedContent dir={dir}>
        <FacetedInput aria-label={`Search ${label} options`} placeholder="Search options..." />
        {selected.length >= MAX_COLLECTION_FILTER_OPTIONS && (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            Deselect an option to add another.
          </p>
        )}
        <FacetedEmpty>No options found.</FacetedEmpty>
        <FacetedList>
          {options.map((option) => (
            <FacetedItem
              key={option.value}
              value={option.value}
              label={option.label}
              aria-label={option.label}
            >
              <span className="min-w-0 flex-1 truncate">{renderOption(option)}</span>
              <FacetedItemIndicator />
            </FacetedItem>
          ))}
        </FacetedList>
      </FacetedContent>
    </Faceted>
  );
}
