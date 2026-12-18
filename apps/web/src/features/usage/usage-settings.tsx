"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";

import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { localRequest } from "@/features/jobs/api";

import { reserveSchema } from "./schemas";
import { UsagePopover } from "./usage-popover";

const queryKey = ["agent-reserve"];
const reserveHelp =
  "Pause background research when any Codex limit reaches your reserve or usage is unavailable. You can still send messages. A request already in progress can use some of your reserve.";

const requestReserve = (init: RequestInit) =>
  localRequest(reserveSchema, "/api/usage/reserve", init);

export function UsageSettings() {
  const title = useId();
  const description = useId();
  const error = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const client = useQueryClient();
  const setting = useQuery({
    queryKey,
    queryFn: ({ signal }) => requestReserve({ signal }),
    retry: false,
  });
  const [edit, setEdit] = useState<{ enabled: boolean; amount: string } | null>(null);
  const save = useMutation({
    mutationFn: (reserve: number | null) =>
      requestReserve({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reserve }),
      }),
    onSuccess: (data) => {
      client.setQueryData(queryKey, data);
      setEdit(null);
      requestAnimationFrame(() => toggle.current?.focus());
    },
  });
  const last = setting.data?.reserve ?? null;
  const draft = edit ?? { enabled: last !== null, amount: String(last ?? 20) };
  const parsed = reserveSchema.safeParse({
    reserve: draft.enabled ? (draft.amount.trim() ? Number(draft.amount) : NaN) : null,
  });
  const canSave = parsed.success && parsed.data.reserve !== last && !save.isPending;

  return (
    <FieldSet className="min-w-0 gap-4" aria-labelledby={title}>
      <FieldLegend
        render={<div />}
        variant="label"
        className="-me-2 mb-0 flex flex-wrap items-center justify-between gap-1"
      >
        <span id={title}>Codex allowance</span>
        <UsagePopover />
      </FieldLegend>
      {setting.data ? (
        <form
          className="@container/reserve flex min-w-0 flex-wrap items-center gap-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) save.mutate(parsed.data.reserve);
          }}
        >
          <div className="me-auto flex min-h-7 items-center gap-1 @max-[23rem]/reserve:basis-full">
            <Field orientation="horizontal" className="w-fit">
              <Checkbox
                ref={toggle}
                aria-describedby={description}
                checked={draft.enabled}
                disabled={save.isPending}
                onCheckedChange={(enabled) => {
                  save.reset();
                  setEdit({ ...draft, enabled });
                }}
              />
              <FieldLabel className="min-h-6">Reserve usage for applications</FieldLabel>
            </Field>
            <InfoTip label="About the usage reserve">{reserveHelp}</InfoTip>
            <span id={description} hidden>
              {reserveHelp}
            </span>
          </div>
          <div className="ms-auto flex items-center gap-2 empty:hidden @max-[23rem]/reserve:ms-6">
            {draft.enabled && (
              <InputGroup className="w-20">
                <InputGroupInput
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  required
                  value={draft.amount}
                  aria-label="Reserve percentage"
                  aria-invalid={!parsed.success}
                  aria-describedby={parsed.success ? description : error + " " + description}
                  disabled={save.isPending}
                  onValueChange={(amount) => {
                    save.reset();
                    setEdit({ ...draft, amount });
                  }}
                />
                <InputGroupAddon align="inline-end" aria-hidden="true">
                  %
                </InputGroupAddon>
              </InputGroup>
            )}
            {(!parsed.success || parsed.data.reserve !== last || save.isPending) && (
              <Button
                type="submit"
                aria-label="Save reserve"
                disabled={!canSave}
                focusableWhenDisabled
                dimWhenDisabled
              >
                {save.isPending ? "Saving…" : "Save"}
              </Button>
            )}
          </div>
          {!parsed.success && (
            <FieldError id={error} className="w-full">
              Enter a whole number from 0 to 100.
            </FieldError>
          )}
          {save.isError && (
            <FieldError className="w-full">
              Couldn’t save. The reserve is still {last === null ? "off" : last + "%"}.
            </FieldError>
          )}
          <output className="sr-only">
            {save.isSuccess && !edit
              ? last === null
                ? "Reserve turned off."
                : "Reserve saved."
              : null}
          </output>
        </form>
      ) : setting.isError ? (
        <Button type="button" variant="outline" onClick={() => void setting.refetch()}>
          Retry loading reserve
        </Button>
      ) : (
        <div>
          <output className="sr-only">Loading reserve…</output>
          <div className="flex h-7 items-center gap-2">
            <Skeleton className="size-4" />
            <Skeleton className="h-3 w-44" />
            <Skeleton variant="round" className="size-3.5" />
          </div>
        </div>
      )}
    </FieldSet>
  );
}
