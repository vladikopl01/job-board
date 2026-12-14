import {
  isActiveFilter,
  isValuelessOperator,
  type CollectionQuery,
} from "@/components/collection/query-schema";

export function jobListRequest({
  view,
  boardId,
  page,
  pageSize,
  q,
  filters,
  sort,
  join,
}: CollectionQuery & {
  view: "unread" | "all";
  boardId: string;
  page: number;
  pageSize: number;
  q: string;
}) {
  // Conditions and selected options are unordered. Sort precedence and editor order stay intact.
  const conditions = filters
    .filter(isActiveFilter)
    .map(({ id, variant, operator, value }) => ({
      id,
      variant,
      operator,
      value: isValuelessOperator(operator)
        ? ""
        : Array.isArray(value)
          ? [...new Set(value)].sort()
          : value,
    }))
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const params = new URLSearchParams({ view, page: String(page) });
  if (q) params.set("q", q);
  if (boardId) params.set("boardId", boardId);
  if (pageSize !== 50) params.set("pageSize", String(pageSize));
  if (conditions.length) {
    // The API requires unique filter IDs. Keep the editor's random IDs out of the request.
    params.set(
      "filters",
      JSON.stringify(conditions.map((rule, i) => ({ ...rule, filterId: String(i) }))),
    );
  }
  if (sort.length) params.set("sort", JSON.stringify(sort));
  if (conditions.length > 1 && join === "or") params.set("join", join);
  return {
    view,
    boardId,
    readFiltered: view === "unread" || conditions.some(({ id }) => id === "readStatus"),
    url: `/api/jobs?${params}`,
  };
}
