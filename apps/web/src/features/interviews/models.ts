import { modelCatalog } from "@job-board/ai-codex/options";
import { queryOptions } from "@tanstack/react-query";
import { useMemo } from "react";
import { browserPreference } from "@/hooks/use-browser-preference";
import { localRequest } from "@/features/jobs/api";

export const modelsQuery = queryOptions({
  queryKey: ["codex-models"],
  queryFn: ({ signal }) => localRequest(modelCatalog, "/api/interviews/models", { signal }),
  staleTime: 5 * 60_000,
  retry: false,
});

const preference = browserPreference("job-board:hidden-models:v1");

export function useHiddenModels() {
  const value = preference.useValue();
  return useMemo(() => {
    try {
      const ids: unknown = JSON.parse(value || "[]");
      if (Array.isArray(ids) && ids.every((id) => typeof id === "string"))
        return new Set<string>(ids);
    } catch {
      // Ignore damaged preferences so the full model list stays available.
    }
    return new Set<string>();
  }, [value]);
}

export function setHiddenModels(ids: Set<string>) {
  preference.set(JSON.stringify([...ids]));
}
