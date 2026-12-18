"use client";

import { useQuery } from "@tanstack/react-query";
import { PlusIcon, SearchIcon, PanelsTopLeftIcon } from "lucide-react";
import {
  parseAsInteger,
  parseAsJson,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { RequestMessage } from "@/components/inline-command";
import { CollectionToolbar } from "@/components/collection/collection-toolbar";
import { MeasuredSkeleton } from "@/components/measured-skeleton";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { useCollectionTable } from "@/components/collection/use-collection-table";
import {
  getSingleIncludedOption,
  isActiveFilter,
  joinOperatorSchema,
  type CollectionFilterItem,
} from "@/components/collection/query-schema";
import { matchesFilter } from "@/lib/data-table-filters";
import { boardColumns } from "./board-columns";
import { boardFiltersSchema, boardSortsSchema } from "./collection-schema";
import { CollectionPagination } from "@/components/collection/collection-pagination";
import { collectionLayouts, CollectionViews } from "@/components/collection/collection-views";
import { SearchInput } from "@/components/collection/search-input";
import { usePageFocus } from "@/components/collection/use-page-focus";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyDescription, EmptyMedia } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { indexErrorMessage } from "@/features/jobs/api";
import { useRefreshBoards, useRefreshSelectedBoards } from "@/features/refresh/queries";
import { RefreshBatchFeedback } from "@/features/refresh/refresh-batch-feedback";
import { useRefreshActivity, useRefreshAllActivity } from "@/features/refresh/refresh-provider";

import { boardErrorMessage, listBoards } from "./api";
import { BoardFormDialog } from "./board-form";
import { BoardSelectionActions, type BoardSelectionAction } from "./board-selection-actions";
import { BoardsCollection } from "./boards-collection";
import { boardLoadingSamples } from "./board-loading-samples";
import { boardsQueryKey, useSetSelectedBoardsArchived } from "./queries";

const activeStatusFilter = {
  id: "status",
  filterId: "board-status",
  variant: "select",
  operator: "eq",
  value: "active",
} satisfies CollectionFilterItem;
const listParsers = {
  view: parseAsStringLiteral(["active", "archived"]),
  layout: parseAsStringLiteral(collectionLayouts).withDefault("table"),
  q: parseAsString.withDefault(""),
  provider: parseAsStringLiteral(["all", "ashby", "lever"]).withDefault("all"),
  page: parseAsInteger.withDefault(1),
  pageSize: parseAsInteger.withDefault(50),
  filters: parseAsJson(boardFiltersSchema).withDefault([activeStatusFilter]),
  sort: parseAsJson(boardSortsSchema).withDefault([]),
  join: parseAsStringLiteral(joinOperatorSchema.options).withDefault("and"),
};

export function BoardsClient() {
  const refreshAll = useRefreshBoards();
  const refreshSelected = useRefreshSelectedBoards();
  const setArchived = useSetSelectedBoardsArchived();
  const refreshing = useRefreshActivity();
  const refreshingAll = useRefreshAllActivity();
  const [input, setInput] = useQueryStates(listParsers);
  const { layout, provider } = input;
  const q = input.q.trim();
  const pageSize = input.pageSize === 10 || input.pageSize === 25 ? input.pageSize : 50;
  const setView = (value: "active" | "archived") =>
    setInput({
      view: null,
      filters: [
        ...input.filters.filter((filter) => filter.id !== "status"),
        { ...activeStatusFilter, value },
      ],
      page: 1,
    });
  const [announcement, setAnnouncement] = useState("");
  const [selection, setSelection] = useState<{ scope: string; ids: string[] } | null>(null);
  const [selectionError, setSelectionError] = useState("");
  const [searchReset, setSearchReset] = useState(0);
  const [addingBoard, setAddingBoard] = useState(false);
  const [locatedBoard, setLocatedBoard] = useState<string | null>(null);
  const focusAfterUpdate = useRef<Element | null>(null);
  const query = useQuery({
    queryKey: boardsQueryKey,
    queryFn: listBoards,
  });
  const { filters, activeFilters } = useMemo(() => {
    const filters = input.filters.filter((filter) => !input.view || filter.id !== "status");
    if (input.view) filters.push({ ...activeStatusFilter, value: input.view });
    if (provider !== "all")
      filters.push({
        id: "provider",
        filterId: "legacy-provider",
        variant: "select",
        operator: "eq",
        value: provider,
      });
    return { filters, activeFilters: filters.filter(isActiveFilter) };
  }, [input.filters, input.view, provider]);
  const statusValue = getSingleIncludedOption(activeFilters, "status");
  const view =
    input.join === "and" && (statusValue === "active" || statusValue === "archived")
      ? statusValue
      : "all";
  const label = view === "all" ? "Boards" : `${view === "active" ? "Active" : "Archived"} boards`;
  const boards = useMemo(() => {
    const search = q.toLocaleLowerCase();
    const matches = query.data?.filter((board) => {
      if (
        search &&
        !`${board.displayName} ${board.canonicalUrl}`.toLocaleLowerCase().includes(search)
      )
        return false;
      if (!activeFilters.length) return true;
      const matchesRule = (filter: CollectionFilterItem) =>
        matchesFilter(boardFilterValue(board, filter.id), filter);
      return input.join === "or"
        ? activeFilters.some(matchesRule)
        : activeFilters.every(matchesRule);
    });
    // The server, cache and duplicate locator share createdAt DESC, id DESC.
    if (!input.sort.length) return matches;
    return matches?.sort((left, right) => {
      for (const sort of input.sort) {
        const compared = boardFilterValue(left, sort.id).localeCompare(
          boardFilterValue(right, sort.id),
          undefined,
          { sensitivity: "base" },
        );
        if (compared) return sort.desc ? -compared : compared;
      }
      return left.id.localeCompare(right.id);
    });
  }, [query.data, activeFilters, input.join, input.sort, q]);
  const page = Math.min(
    Math.max(1, input.page),
    Math.max(1, Math.ceil((boards?.length ?? 0) / pageSize)),
  );
  const hasFilters = activeFilters.some((filter) => filter.id !== "status" || view === "all");
  const filtered = Boolean(q || hasFilters);
  const searchOnly = !!q && !hasFilters;
  const loaded = Boolean(query.data);
  function scopeFor(page: number, pageSize: number) {
    return JSON.stringify([q, page, pageSize, filters, input.sort, input.join]);
  }
  const pageScope = scopeFor(page, pageSize);
  const selectionScope = `${layout}:${pageScope}`;
  const { results, requestPageFocus } = usePageFocus({
    scope: pageScope,
    pending: query.isPending,
  });
  useEffect(() => {
    if (loaded && page !== input.page) void setInput({ page });
  }, [loaded, page, input.page, setInput]);
  useEffect(() => {
    const origin = focusAfterUpdate.current;
    if (!origin || query.isFetching) return;
    focusAfterUpdate.current = null;
    if (!origin.isConnected && document.activeElement === document.body)
      document.getElementById("board-status-filter")?.focus();
  }, [announcement, query.data, query.isFetching, selection]);

  function navigatePage({ page, pageSize }: { page: number; pageSize: number }) {
    requestPageFocus(scopeFor(page, pageSize));
    void setInput({ page, pageSize });
  }

  const displayedBoards = useMemo(() => {
    if (query.isPending) return boardLoadingSamples(view === "archived");
    return boards?.slice((page - 1) * pageSize, page * pageSize) ?? [];
  }, [query.isPending, view, boards, page, pageSize]);
  const selectedBoards =
    loaded && selection?.scope === selectionScope
      ? displayedBoards.filter((board) => selection.ids.includes(board.id))
      : [];
  const selectedIds = selectedBoards.map((board) => board.id);
  if (
    selection &&
    (selection.scope !== selectionScope || selectedIds.length !== selection.ids.length)
  ) {
    setSelection(selectedIds.length ? { scope: selectionScope, ids: selectedIds } : null);
  }
  const table = useCollectionTable({
    data: displayedBoards,
    columns: boardColumns,
    query: { filters, sort: input.sort, join: input.join },
    onQueryChange: (next) => void setInput({ ...next, view: null, provider: "all", page: 1 }),
    storageKey: "boards",
    selectedIds,
    onSelectionChange: (ids) => setSelection(ids.length ? { scope: selectionScope, ids } : null),
  });
  const selectionPending = refreshSelected.isPending || setArchived.isPending;

  const announce = useCallback(
    (message: string, origin?: Element) => {
      focusAfterUpdate.current = origin ?? null;
      setAnnouncement(message);
    },
    [setAnnouncement],
  );

  const emptyState =
    boards && !boards.length && !query.isError ? (
      <Empty variant={layout === "table" ? "default" : "outline"} className="min-h-40">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {filtered ? (
              <SearchIcon aria-hidden="true" />
            ) : (
              <PanelsTopLeftIcon aria-hidden="true" />
            )}
          </EmptyMedia>
          <h3 className="text-sm font-medium tracking-tight">
            {searchOnly ? (
              <>
                No results for “<bdi>{q}</bdi>”
              </>
            ) : filtered ? (
              "No boards match these filters"
            ) : view === "archived" ? (
              "No archived boards"
            ) : view === "active" ? (
              "No active boards yet"
            ) : (
              "No boards yet"
            )}
          </h3>
          {!searchOnly && (
            <EmptyDescription>
              {q ? (
                <>
                  Try a different search for “<bdi>{q}</bdi>” or clear your filters.
                </>
              ) : filtered ? (
                "Clear the filters to see active boards."
              ) : view === "archived" ? (
                "Boards you archive stay here until you restore or delete them."
              ) : query.data?.length ? (
                "Restore an archived board to start tracking its jobs again."
              ) : (
                "Add an Ashby or Lever board to start collecting openings."
              )}
            </EmptyDescription>
          )}
        </EmptyHeader>
        {filtered ? (
          <Button
            variant="outline"
            onClick={() => {
              setSearchReset((reset) => reset + 1);
              if (searchOnly) {
                void setInput({ q: "", page: 1 });
                return;
              }
              void setInput({
                view: null,
                q: "",
                provider: "all",
                filters: [activeStatusFilter],
                page: 1,
              });
            }}
          >
            {searchOnly ? "Clear search" : "Clear filters"}
          </Button>
        ) : view === "active" && query.data?.length ? (
          <Button variant="outline" onClick={() => void setView("archived")}>
            View archived boards
          </Button>
        ) : view !== "archived" ? (
          <DialogTrigger render={<Button type="button" variant="outline" />}>
            <PlusIcon aria-hidden="true" data-icon="inline-start" />
            Add your first board
          </DialogTrigger>
        ) : (
          <Button type="button" variant="outline" onClick={() => void setView("active")}>
            View active boards
          </Button>
        )}
      </Empty>
    ) : null;
  const collection = (
    <BoardsCollection
      emptyState={emptyState}
      boards={displayedBoards}
      table={table}
      layout={layout}
      activeId={locatedBoard}
      label={label}
      onStatus={announce}
    />
  );

  async function applySelectionAction(
    action: BoardSelectionAction,
    ids: string[],
    origin: Element,
  ) {
    setSelectionError("");
    let completed: string[];
    let outcome: string;
    try {
      if (action === "refresh") {
        const { results } = await refreshSelected.mutateAsync(ids);
        completed = results.flatMap((result) =>
          result.kind === "accepted" ? [result.boardId] : [],
        );
        outcome = "queued for refresh";
        if (results.length < ids.length) {
          setSelectionError("Some selected boards are no longer active.");
          void query.refetch();
        }
      } else {
        const { updated, errors } = await setArchived.mutateAsync({
          ids,
          archived: action === "archive",
        });
        completed = updated.map((board) => board.id);
        outcome = action === "archive" ? "archived" : "restored";
        if (errors.length) {
          setSelectionError(
            `Couldn’t ${action} ${errors.length} ${errors.length === 1 ? "board" : "boards"}. ${errors[0]}`,
          );
        }
      }
    } catch (error) {
      setSelectionError(action === "refresh" ? indexErrorMessage(error) : boardErrorMessage(error));
      return;
    }
    if (!completed.length) return;
    setSelection((current) => {
      if (current?.scope !== selectionScope) return current;
      const remaining = current.ids.filter((id) => !completed.includes(id));
      return remaining.length ? { scope: selectionScope, ids: remaining } : null;
    });
    announce(
      `${completed.length} ${completed.length === 1 ? "board" : "boards"} ${outcome}.`,
      origin,
    );
  }

  return (
    <BoardFormDialog
      open={addingBoard}
      onOpenChange={(open) => {
        if (open) setLocatedBoard(null);
        setAddingBoard(open);
      }}
      onOpenChangeComplete={(open) => {
        if (!open && locatedBoard) {
          document.getElementById(`board-${locatedBoard}`)?.focus();
        }
      }}
      finalFocus={locatedBoard === null ? "trigger" : "none"}
      onSaved={(board, action) => {
        setSearchReset((reset) => reset + 1);
        void setInput({
          view: null,
          q: "",
          provider: "all",
          filters: [activeStatusFilter],
          sort: [],
          page: 1,
        });
        setAnnouncement(`${board.displayName} ${action}.`);
        setAddingBoard(false);
      }}
      mode={{
        kind: "add",
        onLocate: (board) => {
          setSearchReset((reset) => reset + 1);
          setLocatedBoard(board.id);
          const index =
            query.data
              ?.filter((item) => Boolean(item.archivedAt) === board.archived)
              .findIndex((item) => item.id === board.id) ?? -1;
          void setInput({
            view: null,
            q: "",
            provider: "all",
            filters: [{ ...activeStatusFilter, value: board.archived ? "archived" : "active" }],
            sort: [],
            page: Math.max(1, Math.floor(index / pageSize) + 1),
          });
          setAddingBoard(false);
        },
      }}
    >
      <output className="sr-only">{announcement}</output>
      <div className="flex min-w-0 flex-col gap-4">
        <CollectionToolbar
          table={table}
          filterTriggerId="board-status-filter"
          actions={
            <>
              <CollectionViews
                label="Board layouts"
                value={layout}
                onChange={(layout) => void setInput({ layout })}
              />
              {layout === "table" ? <DataTableViewOptions table={table} /> : null}
              <Button
                type="button"
                variant="outline"
                disabled={
                  refreshing ||
                  refreshAll.isPending ||
                  !query.data?.some((board) => board.archivedAt === null)
                }
                aria-busy={refreshingAll}
                onClick={() => refreshAll.mutate("manual")}
              >
                <Spinner variant="refresh" spinning={refreshingAll} data-icon="inline-start" />
                Refresh
              </Button>
              <DialogTrigger render={<Button type="button" />}>
                <PlusIcon aria-hidden="true" data-icon="inline-start" />
                New
              </DialogTrigger>
            </>
          }
        >
          <SearchInput
            value={q}
            resetKey={searchReset}
            onChange={(q) => void setInput({ q, page: 1 })}
            label="Search boards"
            placeholder="Search boards…"
          />
        </CollectionToolbar>
        <RefreshBatchFeedback
          batch={refreshAll.isPending || refreshAll.isError ? undefined : refreshAll.data}
          onViewActive={
            view === "archived"
              ? () => {
                  void setView("active");
                  document.getElementById("board-status-filter")?.focus();
                }
              : undefined
          }
        />
        <RefreshBatchFeedback batch={refreshSelected.data} />
        {selectionError ? (
          <Alert variant="destructive">
            <AlertDescription>
              <RequestMessage>{selectionError}</RequestMessage>
            </AlertDescription>
          </Alert>
        ) : null}
        {refreshAll.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              <RequestMessage>{indexErrorMessage(refreshAll.error)}</RequestMessage>
            </AlertDescription>
          </Alert>
        ) : null}
        {query.isError ? (
          <Alert variant="destructive">
            <AlertTitle>
              {query.data ? "Couldn’t update the list" : "Couldn’t load your boards"}
            </AlertTitle>
            <AlertDescription>
              <RequestMessage>{boardErrorMessage(query.error)}</RequestMessage>
              {query.data ? " Your last loaded boards are still shown." : ""}
            </AlertDescription>
            <Button
              type="button"
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
              className="mt-3 justify-self-start"
            >
              {query.isFetching ? "Trying again…" : "Try again"}
            </Button>
          </Alert>
        ) : null}
        <section
          ref={results}
          tabIndex={-1}
          aria-label={label}
          aria-busy={query.isFetching}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-ring"
        >
          {query.isPending ? (
            <MeasuredSkeleton label="Loading boards">{collection}</MeasuredSkeleton>
          ) : null}
          {boards && (boards.length > 0 || !query.isError) && collection}
        </section>
        {query.isPending || boards ? (
          <CollectionPagination
            total={boards?.length}
            page={page}
            pageSize={pageSize}
            label="Boards"
            disabled={query.isPending}
            inlineActions={
              selectedBoards.length ? (
                <BoardSelectionActions
                  boards={selectedBoards}
                  pending={selectionPending}
                  onAction={(action, ids, origin) => void applySelectionAction(action, ids, origin)}
                  onClear={(origin) => {
                    setSelection(null);
                    announce("Board selection cleared.", origin);
                  }}
                />
              ) : null
            }
            onPage={(page) => navigatePage({ page, pageSize })}
            onPageSize={(pageSize) => navigatePage({ page: 1, pageSize })}
          />
        ) : null}
      </div>
    </BoardFormDialog>
  );
}

function boardFilterValue(board: import("./schemas").Board, field: string): string {
  switch (field) {
    case "displayName":
      return board.displayName;
    case "provider":
      return board.provider;
    case "canonicalUrl":
      return board.canonicalUrl;
    case "lastSuccessfulRefreshAt":
      return board.lastSuccessfulRefreshAt ?? "";
    case "createdAt":
      return board.createdAt;
    case "status":
      return board.archivedAt ? "archived" : "active";
    default:
      return "";
  }
}
