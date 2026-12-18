"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { modelsQuery, setHiddenModels, useHiddenModels } from "./models";

export function ModelSettings() {
  const catalog = useQuery(modelsQuery);
  const hidden = useHiddenModels();
  const [failed, setFailed] = useState(false);
  return (
    <FieldSet className="min-w-0 gap-1">
      <FieldLegend variant="label">Show in the interview picker</FieldLegend>
      {catalog.data?.models.map(({ id, name }) => (
        <Field key={id} orientation="horizontal" className="min-h-8">
          <Checkbox
            checked={!hidden.has(id)}
            onCheckedChange={(visible) => {
              const next = new Set(hidden);
              if (visible) next.delete(id);
              else next.add(id);
              try {
                setHiddenModels(next);
                setFailed(false);
              } catch {
                setFailed(true);
              }
            }}
          />
          <FieldLabel className="min-w-0 flex-1">
            <span className="wrap-anywhere">{name}</span>
          </FieldLabel>
        </Field>
      ))}
      {failed && <FieldError>Allow browser storage to save model visibility.</FieldError>}
      {catalog.isPending && (
        <div className="grid gap-1" aria-busy="true">
          <span className="sr-only">Loading models…</span>
          {[1, 2, 3, 4].map((row) => (
            <div className="flex h-8 items-center gap-2" key={row}>
              <Skeleton className="size-4" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      )}
      {!catalog.isPending && !catalog.data?.models.length && (
        <div role="alert" className="flex items-center justify-between gap-2 text-xs">
          Couldn’t find any Codex models.
          <Button
            variant="outline"
            disabled={catalog.isFetching}
            onClick={() => void catalog.refetch()}
          >
            Retry
          </Button>
        </div>
      )}
    </FieldSet>
  );
}
