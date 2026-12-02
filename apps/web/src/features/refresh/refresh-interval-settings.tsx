"use client";

import { useId, useState } from "react";

import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { indexErrorMessage } from "@/features/jobs/api";

import { useRefreshInterval, useSaveRefreshInterval } from "./queries";
import { refreshIntervalSchema, type RefreshInterval } from "./schemas";

type IntervalDraft = { amount: string; unit: RefreshInterval["unit"] };
const intervalUnits = [
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
] satisfies { value: RefreshInterval["unit"]; label: string }[];

export function RefreshIntervalSettings() {
  const interval = useRefreshInterval();
  const save = useSaveRefreshInterval();
  const [edit, setEdit] = useState<IntervalDraft | null>(null);
  const legendId = useId();
  const amountErrorId = useId();
  const saved = interval.data;
  const draft = edit ?? { amount: String(saved?.amount ?? ""), unit: saved?.unit ?? "days" };
  const amount = Number(draft.amount);
  const unitLabel = draft.unit === "days" ? "Day" : "Hour";
  const parsed = refreshIntervalSchema.safeParse({ amount, unit: draft.unit });
  const canSave =
    parsed.success &&
    saved !== undefined &&
    !save.isPending &&
    (amount !== saved.amount || draft.unit !== saved.unit);

  return (
    <FieldSet aria-labelledby={legendId} className="gap-2">
      <FieldLegend render={<div />} variant="label" className="mb-0 flex items-center gap-1">
        <span id={legendId}>Refresh on open</span>
        <InfoTip label="About automatic refresh">
          Minimum time since each board’s last refresh attempt.
        </InfoTip>
      </FieldLegend>
      {saved ? (
        <form
          className="flex flex-col gap-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) save.mutate(parsed.data, { onSuccess: () => setEdit(null) });
          }}
        >
          <div className="flex items-center gap-2">
            <Select<RefreshInterval["unit"]>
              items={intervalUnits}
              value={draft.unit}
              onValueChange={(unit) => {
                if (unit) setEdit({ ...draft, unit });
              }}
              disabled={save.isPending}
            >
              <ButtonGroup aria-label="Refresh interval" className="w-full">
                <Input
                  type="number"
                  min={1}
                  step={1}
                  required
                  aria-label="Refresh interval value"
                  aria-describedby={parsed.success ? undefined : amountErrorId}
                  aria-invalid={!parsed.success}
                  value={draft.amount}
                  onValueChange={(value) => setEdit({ ...draft, amount: value })}
                  disabled={save.isPending}
                />
                <SelectTrigger aria-label="Refresh interval unit" className="w-24 shrink-0">
                  <SelectValue>
                    {unitLabel}
                    {amount === 1 ? "" : "s"}
                  </SelectValue>
                </SelectTrigger>
              </ButtonGroup>
              <SelectContent>
                <SelectGroup>
                  {intervalUnits.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button type="submit" disabled={!canSave} focusableWhenDisabled dimWhenDisabled>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
          {!parsed.success && (
            <FieldError id={amountErrorId}>Enter a positive whole number.</FieldError>
          )}
          {save.isError && <FieldError>{indexErrorMessage(save.error)}</FieldError>}
          <output className="text-muted-foreground empty:sr-only">
            {save.isSuccess && !edit ? "Saved. Applies the next time you open the app." : null}
          </output>
        </form>
      ) : interval.isError ? (
        <div className="flex items-center justify-between gap-2">
          <FieldError>Couldn’t load the refresh interval.</FieldError>
          <Button type="button" variant="outline" onClick={() => void interval.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <output className="text-muted-foreground">Loading refresh interval…</output>
      )}
    </FieldSet>
  );
}
