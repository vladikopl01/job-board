"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BriefcaseBusinessIcon,
  CheckIcon,
  InboxIcon,
  ListChecksIcon,
  SearchIcon,
} from "lucide-react";
import Link from "next/link";
import {
  createSerializer,
  parseAsInteger,
  parseAsJson,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { RequestMessage } from "@/components/inline-command";
import { CollectionPagination } from "@/components/collection/collection-pagination";
import { MeasuredSkeleton } from "@/components/measured-skeleton";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { collectionLayouts, CollectionViews } from "@/components/collection/collection-views";
import { usePageFocus } from "@/components/collection/use-page-focus";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyDescription, EmptyMedia } from "@/components/ui/empty";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleButton } from "@/components/ui/toggle";
import { useCollectionTable } from "@/components/collection/use-collection-table";
import {
  getSingleIncludedOption,
  joinOperatorSchema,
  isActiveFilter,
  type CollectionFilterItem,
  type CollectionQuery,
} from "@/components/collection/query-schema";
import { listBoards } from "@/features/boards/api";
import { boardsQueryKey } from "@/features/boards/queries";
import { availabilityFilter, jobFiltersSchema, jobSortsSchema } from "./collection-schema";
import { useJobColumns } from "./job-columns";

import { indexErrorMessage } from "./api";
import { JobActionBar } from "./job-action-bar";
import { JobsCollection } from "./jobs-collection";
import { JobFilters } from "./job-filters";
import { JobReader } from "./job-reader";
import { jobLoadingSamples } from "./job-loading-samples";
import { jobListRequest } from "./list-request";
import { useJobList, useReadStatePending, useSetReadState } from "./queries";
import { ReadStateError } from "./read-state-controls";
import { readStatusFilterSchema, type JobListItem, type ReadStateInput } from "./schemas";

const listParsers = {
  view: parseAsStringLiteral(["open", "history"]),
  readStatus: parseAsStringLiteral(readStatusFilterSchema.options).withDefault("all"),
  page: parseAsInteger.withDefault(1),
  q: parseAsString.withDefault(""),
  boardId: parseAsString.withDefault(""),
  job: parseAsString,
  layout: parseAsStringLiteral(collectionLayouts).withDefault("table"),
  pageSize: parseAsInteger.withDefault(50),
  filters: parseAsJson(jobFiltersSchema).withDefault([]),
  sort: parseAsJson(jobSortsSchema).withDefault([]),
  join: parseAsStringLiteral(joinOperatorSchema.options).withDefault("and"),
};
const viewLabels = { unread: "Unread", open: "Open", history: "Historical", all: "All" };
const emptyJobs: JobListItem[] = [];

export function JobsClient({
  mode = "jobs",
  boardId: fixedBoardId,
  defaultView = "open",
}: {
  mode?: "inbox" | "jobs";
  boardId?: string;
  defaultView?: "open" | "history";
}) {
  const parsers = useMemo(
    () => ({
      ...listParsers,
      filters: listParsers.filters.withDefault(
        mode === "inbox" ? [] : [availabilityFilter(defaultView)],
      ),
    }),
    [mode, defaultView],
  );
  const [input, setInput] = useQueryStates(parsers);
  const serialize = useMemo(() => createSerializer(parsers), [parsers]);
  const filters = input.filters.filter(({ id }) => {
    if (fixedBoardId && id === "boardId") return false;
    if (mode === "inbox") return id !== "availability" && id !== "readStatus";
    return !input.view || id !== "availability";
  });
  if (mode !== "inbox" && input.view) filters.push(availabilityFilter(input.view));
  const availabilityValue = getSingleIncludedOption(filters, "availability");
  const view =
    mode === "inbox"
      ? "unread"
      : input.join === "and" && (availabilityValue === "open" || availabilityValue === "history")
        ? availabilityValue
        : "all";
  const q = input.q.trim();
  const boardId = fixedBoardId ?? input.boardId;
  const page = Math.min(1_000_000, Math.max(1, input.page));
  const pageSize = input.pageSize === 10 || input.pageSize === 25 ? input.pageSize : 50;
  const readStatus = view === "open" ? input.readStatus : "all";
  function isBoardScope(filter: CollectionFilterItem) {
    return (
      filter.id === "boardId" &&
      filter.operator === "eq" &&
      filter.value === boardId &&
      !filter.disabled
    );
  }
  if (!fixedBoardId && boardId && !filters.some(isBoardScope))
    filters.push({
      id: "boardId",
      filterId: "legacy-board",
      variant: "select",
      operator: "eq",
      value: boardId,
    });
  // Legacy read-status links have their own empty state and reset action.
  const hasFilters = filters.some(
    (filter) => (filter.id !== "availability" || view === "all") && isActiveFilter(filter),
  );
  const filtered = Boolean(q || hasFilters);
  const searchOnly = !!q && !hasFilters && readStatus === "all";
  if (readStatus !== "all")
    filters.push({
      id: "readStatus",
      filterId: "legacy-read",
      variant: "select",
      operator: "eq",
      value: readStatus,
    });
  const filterValue = getSingleIncludedOption(filters, "readStatus");
  const displayReadStatus =
    input.join === "and" && (filterValue === "read" || filterValue === "unread")
      ? filterValue
      : readStatus;
  const editor = { filters, sort: input.sort, join: input.join };
  function requestFor(query: CollectionQuery, requestedPage = page, requestedSize = pageSize) {
    // A legacy board URL is a scope. Repeating it inside an OR would match every job on the board.
    const board = input.boardId && query.filters.find(isBoardScope);
    return jobListRequest({
      ...query,
      filters: board ? query.filters.filter((filter) => filter !== board) : query.filters,
      view: mode === "inbox" ? "unread" : "all",
      boardId: fixedBoardId ?? (board ? input.boardId : ""),
      page: requestedPage,
      pageSize: requestedSize,
      q,
    });
  }
  const request = requestFor(editor);
  const scope = request.url;
  const boards = useQuery({ queryKey: boardsQueryKey, queryFn: listBoards });
  const query = useJobList(request, Boolean(input.job));
  const resolvedPage = query.isPlaceholderData ? undefined : query.data?.page;
  useEffect(() => {
    if (resolvedPage !== undefined && resolvedPage !== input.page)
      void setInput({ page: resolvedPage });
  }, [resolvedPage, input.page, setInput]);

  const readState = useSetReadState();
  const [searchReset, setSearchReset] = useState(0);
  const readPending = useReadStatePending();
  const [selection, setSelection] = useState<{ scope: string; ids: string[] } | null>(null);
  const [actionScope, setActionScope] = useState(scope);
  const [announcement, setAnnouncement] = useState("");
  const returnToRow = useRef<string | null>(null);
  const listScroll = useRef<{ top: number; left: number } | null>(null);
  const previousJob = useRef(input.job);
  const modeButton = useRef<HTMLButtonElement>(null);
  const { results: panel, requestPageFocus } = usePageFocus({
    scope,
    pending: query.isPending || query.isFetching || query.isPlaceholderData,
  });
  const emptyHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterWrite = useRef<{ element: Element; nextIds: string[] } | null>(null);
  const jobs = query.data?.jobs ?? emptyJobs;
  const pathname = mode === "inbox" ? "/inbox" : fixedBoardId ? `/boards/${fixedBoardId}` : "/jobs";
  const postingHref = useCallback(
    (id: string) => serialize(pathname, { ...input, job: id }),
    [input, pathname, serialize],
  );
  const openPosting = useCallback(
    (id: string) => {
      if (!input.job) {
        const scroll = panel.current?.closest<HTMLElement>("[data-workspace-scroll]");
        listScroll.current = { top: scroll?.scrollTop ?? 0, left: scroll?.scrollLeft ?? 0 };
      }
      setSelection(null);
      void setInput({ job: id }, { history: "push", scroll: false });
    },
    [input.job, panel, setInput, setSelection],
  );
  function closeReader() {
    returnToRow.current = input.job;
    void setInput({ job: null }, { history: "push", scroll: false });
  }
  useEffect(() => {
    if (previousJob.current && !input.job && document.activeElement === document.body)
      returnToRow.current = previousJob.current;
    previousJob.current = input.job;
  }, [input.job]);
  useEffect(() => {
    if (input.job || query.isFetching || !returnToRow.current) return;
    const id = returnToRow.current;
    returnToRow.current = null;
    const link =
      panel.current?.querySelector<HTMLElement>(`[data-posting-id="${id}"] h2 a`) ??
      panel.current?.querySelector<HTMLElement>("h2 a");
    (link ?? emptyHeading.current ?? modeButton.current)?.focus({ preventScroll: true });
    if (listScroll.current) {
      panel.current
        ?.closest<HTMLElement>("[data-workspace-scroll]")
        ?.scrollTo({ ...listScroll.current, behavior: "instant" });
      listScroll.current = null;
    }
  }, [input.job, query.isFetching, panel]);
  const isTable = input.layout === "table";
  const selectionInScope = !input.job && selection !== null && selection.scope === scope;
  const selecting = !isTable && selectionInScope;
  const selectedIds = selectionInScope
    ? selection.ids.filter((id) => jobs.some((job) => job.id === id))
    : [];
  // Selection belongs only to the current confirmed page, never to hidden results.
  if (selection && (!selectionInScope || (isTable && selection.ids.length === 0)))
    setSelection(null);
  else if (
    selection &&
    query.data &&
    !query.isPlaceholderData &&
    selectedIds.length !== selection.ids.length
  )
    setSelection({ scope, ids: selectedIds });
  const selectionDisabled = readPending || query.isPlaceholderData || query.isFetching;
  const hasSelection = selectedIds.length > 0;

  const focusSelectionControl = useCallback(() => {
    const control = isTable
      ? panel.current?.querySelector<HTMLElement>("[data-select-all-jobs]")
      : jobs.length > 0
        ? modeButton.current
        : null;
    (control ?? emptyHeading.current ?? panel.current)?.focus();
  }, [isTable, jobs.length, panel]);

  useEffect(() => {
    if (!(selecting || hasSelection) || readPending) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setSelection(null);
      focusSelectionControl();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [selecting, hasSelection, readPending, focusSelectionControl]);

  useEffect(() => {
    const pending = focusAfterWrite.current;
    if (!pending || readPending || !readState.isSuccess || query.isFetching) return;
    focusAfterWrite.current = null;
    if (
      pending.element.isConnected ||
      (document.activeElement !== document.body && document.activeElement !== null)
    )
      return;
    const nextId =
      pending.nextIds.find((id) => query.data?.jobs.some((job) => job.id === id)) ??
      query.data?.jobs[0]?.id;
    const next = nextId
      ? panel.current?.querySelector<HTMLElement>(
          `[data-posting-id="${nextId}"] [data-job-select]:not([inert]), [data-posting-id="${nextId}"] h2 a`,
        )
      : null;
    (next ?? emptyHeading.current ?? panel.current)?.focus();
  }, [readPending, readState.isSuccess, query.isFetching, query.data, panel]);

  const { mutateAsync } = readState;
  const changeReadState = useCallback(
    async (change: ReadStateInput) => {
      const element = document.activeElement;
      const focusedId = element?.closest("[data-posting-id]")?.getAttribute("data-posting-id");
      const index = jobs.findIndex((job) => job.id === focusedId);
      if (element)
        focusAfterWrite.current = {
          element,
          nextIds: [...jobs.slice(index + 1), ...jobs.slice(0, index)].map((job) => job.id),
        };
      setActionScope(scope);
      setAnnouncement("Saving read state…");
      try {
        await mutateAsync(change);
        setSelection((current) =>
          current?.scope === scope
            ? { scope, ids: current.ids.filter((id) => !change.ids.includes(id)) }
            : current,
        );
        setAnnouncement(
          `${change.ids.length} ${change.ids.length === 1 ? "job" : "jobs"} marked ${change.read ? "read" : "unread"}.`,
        );
      } catch {
        focusAfterWrite.current = null;
        setAnnouncement("Read state could not be saved.");
      }
    },
    [jobs, mutateAsync, scope, setActionScope, setAnnouncement, setSelection],
  );

  const readJob = useCallback(
    (job: JobListItem) => changeReadState({ ids: [job.id], read: job.readAt === null }),
    [changeReadState],
  );

  function finishSelection() {
    setSelection(null);
    focusSelectionControl();
  }

  function navigatePage({ page, pageSize }: { page: number; pageSize: number }) {
    requestPageFocus(requestFor(editor, page, pageSize).url);
    void setInput({ page, pageSize, job: null });
  }

  const columns = useJobColumns({
    boards: boards.data,
    fixedBoard: Boolean(fixedBoardId),
    inbox: mode === "inbox",
  });
  const displayedJobs = query.isPending
    ? jobLoadingSamples({ history: view === "history", read: displayReadStatus === "read" })
    : jobs;
  const table = useCollectionTable({
    data: displayedJobs,
    columns,
    query: editor,
    onQueryChange: (next) => {
      const nextRequest = requestFor(next);
      const changed = nextRequest.url !== scope;
      void setInput({
        ...next,
        view: null,
        boardId: fixedBoardId ? "" : nextRequest.boardId,
        readStatus: "all",
        ...(changed && { page: 1, job: null }),
      });
    },
    storageKey: mode === "inbox" ? "inbox" : "jobs",
    selectedIds,
    onSelectionChange: (ids) => setSelection({ scope, ids }),
  });
  const emptyState =
    query.data && !jobs.length && !query.isError ? (
      <Empty variant={isTable ? "default" : "outline"} className="min-h-40">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            {filtered ? (
              <SearchIcon aria-hidden="true" />
            ) : mode === "inbox" ? (
              <InboxIcon aria-hidden="true" />
            ) : (
              <BriefcaseBusinessIcon aria-hidden="true" />
            )}
          </EmptyMedia>
          <h2
            ref={emptyHeading}
            tabIndex={-1}
            className="rounded-sm text-sm font-medium tracking-tight outline-ring focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {searchOnly ? (
              <>
                No results for “<bdi>{q}</bdi>”
              </>
            ) : filtered ? (
              "No jobs match these filters"
            ) : view === "all" ? (
              "No jobs yet"
            ) : view === "history" ? (
              "No posting history yet"
            ) : query.data.boardCount === 0 ? (
              "No boards yet"
            ) : query.data.indexedBoardCount === 0 ? (
              "No indexed jobs yet"
            ) : view === "unread" ? (
              "No unread jobs"
            ) : readStatus === "read" ? (
              "No read jobs in Open"
            ) : readStatus === "unread" ? (
              "No unread jobs in Open"
            ) : (
              "No open jobs in your index"
            )}
          </h2>
          {!searchOnly && (
            <EmptyDescription>
              {q ? (
                <>
                  Try a different search for “<bdi>{q}</bdi>” or clear your filters.
                </>
              ) : filtered ? (
                "Clear the filters to see more postings."
              ) : view === "history" ? (
                "Closed and replaced postings appear here along with jobs from archived boards."
              ) : query.data.boardCount === 0 ? (
                "Add a company board to collect openings."
              ) : query.data.indexedBoardCount === 0 ? (
                "Check your boards for the first refresh result."
              ) : view === "unread" ? (
                "New openings appear here when your boards refresh."
              ) : readStatus !== "all" ? (
                "Include both read and unread postings to see more jobs."
              ) : (
                "New openings appear when your boards refresh."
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
                void setInput({ q: "", page: 1, job: null });
                return;
              }
              void setInput({
                q: "",
                boardId: "",
                readStatus: "all",
                view: null,
                page: 1,
                job: null,
                filters: [],
              });
            }}
          >
            {searchOnly ? "Clear search" : "Clear filters"}
          </Button>
        ) : view === "unread" && query.data.indexedBoardCount > 0 ? (
          <Link href="/jobs?view=open" className={buttonVariants({ variant: "outline" })}>
            Browse open jobs
          </Link>
        ) : view === "open" && readStatus !== "all" && query.data.indexedBoardCount > 0 ? (
          <Button variant="outline" onClick={() => void setInput({ readStatus: "all", page: 1 })}>
            Show all open jobs
          </Button>
        ) : (
          <Link href="/boards" className={buttonVariants({ variant: "outline" })}>
            {query.data.boardCount === 0 ? "Add a board" : "Manage boards"}
          </Link>
        )}
      </Empty>
    ) : null;
  const collection = (
    <JobsCollection
      emptyState={emptyState}
      table={table}
      inbox={mode === "inbox"}
      layout={input.layout}
      label={`${viewLabels[view]} jobs`}
      history={view === "history" || view === "all"}
      selecting={selecting}
      selectionDisabled={selectionDisabled}
      readPending={readPending || query.isPlaceholderData}
      activeId={input.job}
      postingHref={postingHref}
      onOpen={openPosting}
      onRead={readJob}
    />
  );

  return (
    <div className="@container/jobs flex min-w-0 flex-col gap-4">
      <JobFilters
        q={q}
        searchReset={searchReset}
        table={table}
        actions={
          <>
            <CollectionViews
              label="Job layouts"
              value={input.layout}
              onChange={(layout) => void setInput({ layout })}
            />
            {isTable ? (
              <DataTableViewOptions table={table} />
            ) : (
              <ToggleButton
                ref={modeButton}
                variant={selecting ? "default" : "outline"}
                disabled={
                  Boolean(input.job) ||
                  (selecting ? readPending : selectionDisabled || jobs.length === 0)
                }
                pressed={selecting}
                onPressedChange={(pressed) => setSelection(pressed ? { scope, ids: [] } : null)}
              >
                {selecting ? (
                  <CheckIcon aria-hidden="true" data-icon="inline-start" />
                ) : (
                  <ListChecksIcon aria-hidden="true" data-icon="inline-start" />
                )}
                {selecting ? "Done" : "Select"}
              </ToggleButton>
            )}
          </>
        }
        onChange={(change) =>
          void setInput({
            ...change,
            page: 1,
            job: null,
          })
        }
      />
      {boards.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            Couldn’t load board filter options.{" "}
            <RequestMessage>{indexErrorMessage(boards.error)}</RequestMessage>
          </AlertDescription>
          <Button
            variant="outline"
            disabled={boards.isFetching}
            onClick={() => void boards.refetch()}
          >
            Retry board options
          </Button>
        </Alert>
      ) : null}
      <section
        ref={panel}
        tabIndex={-1}
        aria-label={mode === "inbox" ? "Inbox jobs" : `${viewLabels[view]} jobs`}
        aria-busy={query.isFetching}
        className="min-w-0 outline-ring focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        {query.isPending ? (
          <MeasuredSkeleton label="Loading jobs">{collection}</MeasuredSkeleton>
        ) : null}
        {query.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              <RequestMessage>{indexErrorMessage(query.error)}</RequestMessage>
            </AlertDescription>
            <Button
              variant="outline"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              Try again
            </Button>
          </Alert>
        ) : null}
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
        {readState.isError && actionScope === scope ? (
          <ReadStateError
            error={readState.error}
            disabled={readPending}
            onRetry={() => {
              if (readState.variables) void changeReadState(readState.variables);
            }}
          />
        ) : null}
        {query.data &&
          (jobs.length > 0 ? (
            <FieldSet className="min-w-0 gap-5">
              <FieldLegend className="sr-only">
                {selecting ? "Select jobs on this page" : "Jobs on this page"}
              </FieldLegend>
              {collection}
            </FieldSet>
          ) : (
            !query.isError && collection
          ))}
      </section>
      {query.isPending || query.data ? (
        <CollectionPagination
          total={query.data?.total}
          page={query.data?.page ?? page}
          pageSize={query.data?.pageSize ?? pageSize}
          label="Jobs"
          disabled={query.isFetching}
          actions={
            selectedIds.length ? (
              <JobActionBar
                pageIds={jobs.map((job) => job.id)}
                selectedIds={selectedIds}
                disabled={selectionDisabled}
                readPending={readPending}
                onSelect={(ids) => setSelection({ scope, ids })}
                onClear={() => {
                  setSelection(isTable ? null : { scope, ids: [] });
                  focusSelectionControl();
                }}
                onRead={(change) => void changeReadState(change)}
                onDone={isTable ? undefined : finishSelection}
              />
            ) : null
          }
          onPage={(page) => navigatePage({ page, pageSize })}
          onPageSize={(pageSize) => navigatePage({ page: 1, pageSize })}
        />
      ) : null}
      {input.job ? (
        <JobReader
          id={input.job}
          jobs={jobs}
          collection={mode === "inbox" ? "Inbox" : "jobs"}
          onOpen={openPosting}
          onClose={closeReader}
        />
      ) : null}
    </div>
  );
}
