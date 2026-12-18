"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useCollectionVirtualizer } from "@/components/collection/use-collection-virtualizer";
import { memo, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { localRequest } from "@/features/jobs/api";
import { Message as ChatMessage, Bubble } from "@/components/ui/message";
import { Trace, TraceLine } from "@/components/ui/trace";
import { ScrollArea } from "@/components/ui/scroll-area";
import { historyPage, type Message } from "./schemas";

import { SourceText } from "@/features/sources/source-text";
import { RequestNavigator } from "./request-navigator";

type Cursor = { at: number } | { before: number } | { after: number } | null;
type Jump = (id: string) => void;

type Step = { id: string; text: string; changes?: Message["changes"] };
type ActivityRow = {
  id: string;
  steps: Step[];
  running: boolean;
  completed?: { durationMs: number | null };
};
type Row = { id: string; message: Message } | ActivityRow;

function rowSequence(row: Row) {
  return "message" in row ? row.message.sequence : Number(row.steps[0]?.id) || Infinity;
}

function timelineRows(messages: Message[], activity: string | null) {
  const rows: Row[] = [];
  function step(id: string, text: string, running: boolean, startsTurn = false) {
    const last = rows.at(-1);
    if (!startsTurn && last && "steps" in last && !last.completed) {
      // The current status and the saved log can contain the same checkpoint.
      if (last.steps.at(-1)?.text !== text) last.steps.push({ id, text });
      last.running = running;
    } else rows.push({ id, steps: [{ id, text }], running });
  }
  function entry(message: Message) {
    const id = String(message.sequence);
    if (message.role === "progress" && !message.changes?.length && message.durationMs === null)
      step(id, message.text, false, message.startsTurn);
    else rows.push({ id, message });
  }
  // Older saved interviews used interviewer messages for interim summaries
  // and have no timing on their last reply. Never fold across a request boundary.
  let turn: Message[] = [];
  function flush() {
    const first = turn.findIndex((message) => message.role === "progress");
    const final = turn.findLastIndex(
      (message) => message.role === "interviewer" || message.durationMs !== null,
    );
    const answer = turn[final];
    if (answer && first >= 0 && first < final) {
      turn.slice(0, first).forEach(entry);
      const steps = turn.slice(first, final).map(({ sequence, text, changes }) => ({
        id: String(sequence),
        text,
        changes,
      }));
      rows.push({
        id: "done-" + answer.sequence,
        steps,
        running: false,
        completed: { durationMs: answer.durationMs },
      });
      turn.slice(final).forEach(entry);
    } else turn.forEach(entry);
    turn = [];
  }
  for (const message of messages) {
    if (message.startsTurn || message.role === "candidate") flush();
    turn.push(message);
    if (message.durationMs !== null) flush();
  }
  flush();
  if (activity) step("current", activity, true);
  return rows;
}

function workedFor(ms: number) {
  const seconds = Math.round(ms / 1000);
  if (!seconds) return "Worked for less than a second";
  return (
    "Worked for " + (seconds >= 60 ? Math.floor(seconds / 60) + "m " : "") + (seconds % 60) + "s"
  );
}

function Activity({ row, jump }: { row: ActivityRow; jump: Jump }) {
  const { steps, running, completed } = row;
  const current = steps.at(-1);
  if (!current) return null;
  const earlier = completed ? steps : steps.slice(0, -1);
  const summary = completed ? (
    completed.durationMs === null ? (
      "Activity (" + steps.length + ")"
    ) : (
      workedFor(completed.durationMs)
    )
  ) : (
    <TraceLine running={running}>{current.text}</TraceLine>
  );
  return (
    <Trace summary={summary}>
      {earlier.length > 0 && (
        <ol aria-label={completed ? "Activity" : "Earlier activity"} className="space-y-2">
          {earlier.map(({ id, text, changes }) => (
            <li className="whitespace-pre-wrap wrap-anywhere" key={id}>
              <SourceText>{text}</SourceText>
              <SavedChanges changes={changes} jump={jump} />
            </li>
          ))}
        </ol>
      )}
    </Trace>
  );
}

function SavedChanges({ changes, jump }: { changes: Message["changes"] | undefined; jump: Jump }) {
  if (!changes?.length) return null;
  return (
    <div className="grid min-w-0 gap-1 border-s-2 ps-2">
      <span className="flex items-center gap-1 font-medium text-muted-foreground">
        <CheckIcon aria-hidden="true" className="size-3.5 text-success-foreground" />
        Saved to Profile
      </span>
      {changes.map((change) => (
        <Button key={change.id} variant="ghost" size="content" onClick={() => jump(change.id)}>
          <span className="min-w-0 text-start whitespace-normal wrap-anywhere">{change.label}</span>
          <ArrowUpRightIcon aria-hidden="true" className="text-muted-foreground rtl:-scale-x-100" />
        </Button>
      ))}
    </div>
  );
}

const Entry = memo(function Entry({ message, jump }: { message: Message; jump: Jump }) {
  const candidate = message.role === "candidate";
  return (
    <ChatMessage
      align={candidate ? "end" : "start"}
      aria-label={candidate ? "You" : message.role === "progress" ? "Activity" : "Interviewer"}
    >
      <Bubble variant={candidate ? "muted" : "ghost"}>
        <SourceText>{message.text}</SourceText>
      </Bubble>
      <SavedChanges changes={message.changes} jump={jump} />
    </ChatMessage>
  );
});

export function Timeline({
  id,
  version,
  jump,
  activity,
}: {
  id: string;
  version: number;
  jump: Jump;
  activity: string | null;
}) {
  const [origin, setOrigin] = useState<{ at: number; revision: number } | null>(null);
  const target = useRef<number | null>(null);
  const pages = useInfiniteQuery({
    queryKey: origin ? ["interviews", id, "messages", origin] : ["interviews", id, "messages"],
    initialPageParam: (origin ? { at: origin.at } : null) as Cursor,
    placeholderData: keepPreviousData,
    gcTime: 0,
    maxPages: 3,
    queryFn: ({ signal, pageParam }) => {
      const params = new URLSearchParams({ id, page: "messages" });
      if (pageParam)
        for (const [key, value] of Object.entries(pageParam)) params.set(key, String(value));
      return localRequest(historyPage, "/api/interviews?" + params, { signal });
    },
    getPreviousPageParam: (page) => (page.older ? { before: page.older } : undefined),
    getNextPageParam: (page) => (page.newer ? { after: page.newer } : undefined),
  });
  const lastVersion = useRef(version);
  const atEnd = useRef(true);
  const refresh = useEffectEvent(async (signal: AbortSignal) => {
    const follow = atEnd.current && !pages.hasNextPage;
    const refreshed = await pages.refetch();
    // After a prepend, refetch starts at the oldest cursor. A new reply can then
    // fall just beyond the last full page, even while the reader is at the end.
    if (
      !signal.aborted &&
      follow &&
      atEnd.current &&
      refreshed.isSuccess &&
      refreshed.data.pages.at(-1)?.newer
    )
      await pages.fetchNextPage({ cancelRefetch: false });
  });
  useEffect(() => {
    if (lastVersion.current !== version) {
      lastVersion.current = version;
      const request = new AbortController();
      void refresh(request.signal);
      return () => request.abort();
    }
  }, [version]);
  const messages = pages.data?.pages.flatMap((page) => page.messages) ?? [];
  const rows = timelineRows(messages, pages.hasNextPage ? null : activity);
  const virtual = useCollectionVirtualizer<HTMLDivElement, HTMLDivElement>({
    items: rows,
    anchorTo: "end",
    estimateSize: 92,
  });
  const requests = pages.data?.pages.at(-1)?.requests ?? [];
  const visible = rows[virtual.firstVisibleIndex];
  const [atBottom, setAtBottom] = useState(true);
  const current =
    atBottom && !pages.hasNextPage
      ? requests.at(-1)
      : visible && requests.findLast((seq) => seq <= rowSequence(visible));
  function jumpToRequest(sequence: number) {
    // A seek starts a fresh, bounded window even if an earlier jump used the same cursor.
    target.current = sequence;
    const index = rows.findIndex((row) => rowSequence(row) === sequence);
    if (index >= 0 && !pages.isPlaceholderData) {
      target.current = null;
      scrollToRow(index);
    } else setOrigin((previous) => ({ at: sequence, revision: (previous?.revision ?? 0) + 1 }));
  }
  function scrollToRow(index: number) {
    if (virtual.enabled) virtual.scrollToIndex(index, { align: "start" });
    else virtual.ref.current?.children[index]?.scrollIntoView?.({ block: "start" });
  }
  const latest = messages.at(-1)?.sequence;
  const initial = useRef(true);
  useLayoutEffect(() => {
    if (target.current !== null && !pages.isPlaceholderData) {
      const index = rows.findIndex((row) => rowSequence(row) === target.current);
      if (index >= 0) {
        target.current = null;
        scrollToRow(index);
      }
    } else if (initial.current && latest) {
      virtual.scrollToEnd();
      initial.current = false;
    }
  });

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {requests.length > 1 && (
        <RequestNavigator
          id={id}
          requests={requests}
          messages={messages}
          hasNext={pages.hasNextPage}
          current={current}
          onJump={jumpToRequest}
        />
      )}
      <ScrollArea
        stickToEnd={!pages.hasNextPage}
        data-virtual-scroll
        role="log"
        aria-label="Interview messages"
        style={{ overflowAnchor: "none" }}
        onScroll={(event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          atEnd.current = scrollHeight - clientHeight - scrollTop < 32;
          setAtBottom(atEnd.current);
          if (pages.isFetching || scrollHeight <= clientHeight) return;
          if (scrollTop < 32 && pages.hasPreviousPage) void pages.fetchPreviousPage();
          else if (atEnd.current && pages.hasNextPage) void pages.fetchNextPage();
        }}
      >
        <div className="min-w-0 px-4">
          {pages.hasPreviousPage && (
            <Button
              variant="link"
              disabled={pages.isFetching}
              onClick={() => void pages.fetchPreviousPage()}
            >
              Earlier messages
            </Button>
          )}
          {pages.isError && (
            <Button variant="outline" onClick={() => void pages.refetch()}>
              Retry loading messages
            </Button>
          )}
          {pages.isPending && <output>Loading messages…</output>}

          <div
            ref={virtual.ref}
            onFocusCapture={virtual.onFocusCapture}
            className="relative w-full"
            style={virtual.enabled ? { height: virtual.totalSize } : undefined}
          >
            {virtual.items.map((item) => {
              const row = rows[item.index];
              return row ? (
                <div
                  ref={virtual.enabled ? virtual.measureElement : undefined}
                  data-virtual-key={item.key}
                  data-index={item.index}
                  key={item.key}
                  className={virtual.enabled ? "absolute inset-x-0 top-0" : undefined}
                  style={
                    virtual.enabled
                      ? { transform: "translateY(" + (item.start - virtual.scrollMargin) + "px)" }
                      : undefined
                  }
                >
                  {"message" in row ? (
                    <Entry message={row.message} jump={jump} />
                  ) : (
                    <Activity row={row} jump={jump} />
                  )}
                </div>
              ) : null;
            })}
          </div>
          {pages.hasNextPage && (
            <Button
              variant="link"
              disabled={pages.isFetching}
              onClick={() => void pages.fetchNextPage()}
            >
              Later messages
            </Button>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
