"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { RequestMessage } from "@/components/inline-command";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { InputGroupInput } from "@/components/ui/input-group";
import { SearchField } from "@/components/ui/search-field";
import { Skeleton } from "@/components/ui/skeleton";

import { RemovalReview } from "./removal-review";
import {
  breakdown,
  canRemove,
  labels,
  measure,
  readStorage,
  removeItems,
  share,
  size,
  type Category,
  type Segment,
} from "./storage";
import { UsageBreakdown } from "./usage-breakdown";

const storageKey = ["storage"];

export function StorageView() {
  const client = useQueryClient();
  const storage = useQuery({
    queryKey: storageKey,
    queryFn: readStorage,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  const removal = useMutation({
    mutationFn: removeItems,
    retry: false,
    onSettled: async (_, _error, { category }) => {
      // A failed batch may already have removed some items.
      if (category !== "cache") {
        void client.invalidateQueries({ queryKey: ["interviews"] });
        void client.invalidateQueries({ queryKey: ["profile-sources"] });
      }
      await client.invalidateQueries({ queryKey: storageKey, refetchType: "all" });
    },
  });
  const [category, setCategory] = useState<Category | null>(null);
  const [other, setOther] = useState(false);
  const [search, setSearch] = useState("");
  const [hovered, setHovered] = useState<Segment | null>(null);
  const [focused, setFocused] = useState<Segment | null>(null);
  const [selected, setSelected] = useState(new Set<string>());
  const searchInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<Category | null>(null);
  const manageId = useId();
  const { total, scope, rows, segments, members, inOther } = useMemo(
    () => breakdown(storage.data ?? [], category, other, search),
    [storage.data, category, other, search],
  );
  const active = [hovered, focused].find(
    (part) => part && (segments.includes(part) || rows.includes(part)),
  );
  const displayed = active ?? scope;
  const denominator = active ? scope : total;
  const eligible = rows.flatMap((row) => row.items.filter(canRemove));
  const selection = members.filter((item) => selected.has(item.id) && canRemove(item));
  const outsideView = selection.length - eligible.filter((item) => selected.has(item.id)).length;
  const busy = removal.isPending || storage.isFetching;

  useLayoutEffect(() => {
    if (category) heading.current?.focus();
    else if (previous.current) {
      const manage = document.getElementById(`${manageId}-${previous.current}`);
      (manage ?? heading.current)?.focus();
    }
    previous.current = category;
  }, [category, other, manageId]);

  function navigate(next: Category | null, expand = false) {
    if (category !== next) {
      setSelected(new Set());
      if (!removal.isPending) removal.reset();
    }
    setCategory(next);
    setOther(expand);
    setSearch("");
  }

  const retry = (
    <Button
      variant="outline"
      disabled={busy}
      focusableWhenDisabled
      onClick={async () => {
        const result = await storage.refetch();
        if (result.isSuccess) heading.current?.focus();
      }}
    >
      Retry
    </Button>
  );
  const title = category ? labels[category] : "All storage";
  return (
    <section
      aria-label="Workspace storage"
      aria-busy={storage.isPending}
      className="relative -mx-1 flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-none px-1 text-xs/relaxed [container-type:size]"
    >
      <header className="flex shrink-0 flex-col gap-1">
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-2">
          {category ? (
            <>
              <Breadcrumb aria-label="Storage path">
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <Button variant="link" size="breadcrumb" onClick={() => navigate(null)}>
                      Storage
                    </Button>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {inOther ? (
                      <Button variant="link" size="breadcrumb" onClick={() => navigate(category)}>
                        {title}
                      </Button>
                    ) : (
                      <BreadcrumbPage>{title}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                  {inOther && (
                    <>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>
                        <BreadcrumbPage>Other</BreadcrumbPage>
                      </BreadcrumbItem>
                    </>
                  )}
                </BreadcrumbList>
              </Breadcrumb>
              <Button
                variant="muted-ghost"
                size="responsive-icon"
                className="@max-sm:ms-auto"
                onClick={() => navigate(null)}
              >
                <ArrowLeftIcon
                  aria-hidden="true"
                  data-icon="inline-start"
                  className="rtl:rotate-180"
                />
                <span>All storage</span>
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground">Local workspace</p>
          )}
        </div>
        <h3
          tabIndex={-1}
          ref={heading}
          className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-2 rounded-sm tabular-nums outline-ring focus-visible:outline-2 focus-visible:outline-offset-2 @max-sm:grid-rows-[auto_1lh]"
        >
          <span className="sr-only">
            {active?.label ?? title} {inOther && !active ? "Other" : ""}
          </span>
          {storage.isPending ? (
            <>
              <output className="sr-only">Measuring local storage…</output>
              <span className="flex h-8 items-center">
                <Skeleton className="h-6 w-28" />
              </span>
              <Skeleton className="col-start-3 row-start-1 h-3 w-14 self-center" />
            </>
          ) : (
            <>
              <span className="text-2xl font-semibold tracking-tight">
                {storage.data ? size(displayed) : "Unavailable"}
              </span>
              {(category || active) && (
                <span className="text-muted-foreground @max-sm:col-span-full @max-sm:row-start-2">
                  of {size(denominator)} total
                  {denominator.bytes > 0 &&
                    !denominator.incomplete &&
                    " · " +
                      (displayed.incomplete ? "—" : share(displayed.bytes, denominator.bytes))}
                </span>
              )}
              {storage.data && (
                <span className="col-start-3 row-start-1 text-muted-foreground">Estimated</span>
              )}
            </>
          )}
        </h3>
      </header>
      {storage.isPending && (
        <>
          <Skeleton variant="round" className="h-4 shrink-0" />
          <div className="flex h-7 shrink-0 items-center justify-between" aria-hidden="true">
            <p className="font-medium">By category</p>
            <Skeleton className="h-3 w-20" />
          </div>
          <div
            aria-hidden="true"
            className="min-h-0 overflow-hidden pe-2 [scrollbar-gutter:stable] [@container(height<20rem)]:flex-none"
          >
            {Object.keys(labels).map((key) => (
              <div key={key} className="group flex h-11 items-center gap-3 px-2 @max-sm:gap-1">
                <Skeleton variant="round" className="size-2.5 shrink-0" />
                <Skeleton className="h-3 w-24 min-w-0 group-even:w-16 group-last:w-12" />
                <Skeleton className="ms-auto h-3 w-12 shrink-0" />
                <Skeleton className="h-3 w-10 shrink-0" />
                <Skeleton className="size-3.5 shrink-0" />
              </div>
            ))}
          </div>
        </>
      )}
      {(storage.isError || total.incomplete) && (
        <Alert>
          <AlertDescription>
            {storage.isError
              ? "Couldn’t check local storage. Retry for current sizes."
              : "Some sizes are unavailable. Totals and shares only include measured items."}
          </AlertDescription>
          <AlertAction>{retry}</AlertAction>
        </Alert>
      )}
      {storage.data && (
        <UsageBreakdown
          category={category}
          depth={category ? (other ? 2 : 1) : 0}
          segments={segments}
          active={active}
          onHover={setHovered}
          onFocusRow={setFocused}
          rows={rows}
          bytes={scope.bytes}
          selected={selected}
          pending={busy}
          manageId={manageId}
          onManage={navigate}
          onOther={() => navigate(category, true)}
          search={search.trim()}
          onClearSearch={() => {
            setSearch("");
            searchInput.current?.focus();
          }}
          onSelect={(id, checked) => {
            const next = new Set(selected);
            if (checked) next.add(id);
            else next.delete(id);
            setSelected(next);
          }}
        >
          <div className="flex min-h-7 shrink-0 items-center justify-between gap-2">
            {category ? (
              <>
                <SearchField>
                  <InputGroupInput
                    ref={searchInput}
                    type="search"
                    aria-label={`Search all ${title.toLowerCase()}`}
                    placeholder="Search by name…"
                    value={search}
                    onValueChange={setSearch}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && search) {
                        event.preventDefault();
                        setSearch("");
                      }
                    }}
                  />
                </SearchField>
                <output className="shrink-0 text-muted-foreground tabular-nums">
                  {search.trim() || inOther
                    ? `${rows.length} of ${members.length}`
                    : `${members.length} ${members.length === 1 ? "item" : "items"}`}
                </output>
              </>
            ) : (
              <>
                <p className="font-medium">By category</p>
                <span className="text-muted-foreground tabular-nums">
                  {rows.length} {rows.length === 1 ? "category" : "categories"}
                </span>
              </>
            )}
          </div>
        </UsageBreakdown>
      )}
      {removal.isError && (
        <Alert variant="destructive">
          <AlertDescription>
            <RequestMessage>{removal.error.message}</RequestMessage>{" "}
            {selection.length > 0 &&
              !storage.isError &&
              "Review the remaining selection to try again."}
          </AlertDescription>
        </Alert>
      )}
      {removal.isPending && <output>Updating storage…</output>}
      {removal.isSuccess && (
        <output>
          {removal.variables.category === "cache"
            ? "Selected cache cleared."
            : "Selected items deleted."}
        </output>
      )}
      {category === "profile" || category === "jobs" ? (
        <footer className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 flex-1 basis-44 text-muted-foreground">
            {category === "profile"
              ? "Edit saved statements in Profile."
              : "Includes retained postings and refresh history."}
          </p>
          <DialogClose
            render={
              <Link
                href={category === "jobs" ? "/boards" : "/profile"}
                prefetch={false}
                className={buttonVariants({ variant: "outline" })}
              />
            }
          >
            Open {category === "jobs" ? "Boards" : "Profile"}
            <ArrowUpRightIcon
              aria-hidden="true"
              data-icon="inline-end"
              className="rtl:-scale-x-100"
            />
          </DialogClose>
        </footer>
      ) : category && (eligible.length > 0 || selection.length > 0) ? (
        <footer className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              setSelected(selection.length ? new Set() : new Set(eligible.map((item) => item.id)))
            }
          >
            {selection.length
              ? "Clear selection"
              : search.trim()
                ? `Select matches (${eligible.length})`
                : `Select all ${eligible.length}`}
          </Button>
          <output className="me-auto tabular-nums">
            {selection.length ? `${selection.length} selected · ${size(measure(selection))}` : null}
            {outsideView > 0 && (
              <span className="block text-muted-foreground-strong">
                {outsideView} outside this view
              </span>
            )}
          </output>
          <RemovalReview
            category={category}
            selected={selection}
            disabled={busy || storage.isError}
            returnTo={heading}
            onConfirm={(ids) => {
              removal.mutate({ category, ids }, { onSuccess: () => setSelected(new Set()) });
            }}
          />
        </footer>
      ) : null}
    </section>
  );
}
