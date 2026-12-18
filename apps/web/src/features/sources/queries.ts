import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { indexErrorMessage, localRequest } from "@/features/jobs/api";
import { sourceCommand, sourceList } from "./schemas";

const endpoint = "/api/sources";

export const sourcesQuery = queryOptions({
  queryKey: ["profile-sources"],
  queryFn: ({ signal }) => localRequest(sourceList, endpoint, { signal }),
});

export async function saveSource(client: QueryClient, input: unknown) {
  const command = sourceCommand.parse(input);
  const rows = await localRequest(sourceList, endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(command),
  }).catch((error: unknown) => {
    throw new Error(indexErrorMessage(error));
  });
  await client.cancelQueries({ queryKey: sourcesQuery.queryKey });
  client.setQueryData(sourcesQuery.queryKey, rows);
  void client.invalidateQueries({ queryKey: ["storage"] });
  void client.invalidateQueries({ queryKey: ["profile", "repositories"] });
  return rows;
}
