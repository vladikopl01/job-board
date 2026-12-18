import { useMutation } from "@tanstack/react-query";
import { localRequest } from "@/features/jobs/api";
import { sourceList } from "./schemas";

export function useOpenSourceFile() {
  return useMutation({
    mutationFn: (id: string) =>
      localRequest(sourceList, "/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "open-file", id }),
      }),
    retry: false,
  });
}
