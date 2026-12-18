"use client";
import type { ModelOptions } from "@job-board/ai-codex/options";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import {
  ChevronRightIcon,
  HistoryIcon,
  LoaderCircleIcon,
  MessageSquarePlusIcon,
  XIcon,
} from "lucide-react";
import { use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SettingsOpenContext } from "@/components/settings-open-context";
import { LocalDateText } from "@/components/local-date-text";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "@/components/ui/empty";
import { TextTooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { localRequest } from "@/features/jobs/api";
import { ProfileEditor } from "@/features/profile/profile-editor";
import { profileQuery } from "@/features/profile/queries";
import { useIsMobile } from "@/hooks/use-mobile";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useHiddenModels } from "./models";
import { InterviewPanel, type InterviewTarget } from "./panel";
import { interviewSchema, type Interview } from "./schemas";

const states = {
  waiting: "In progress",
  running: "Working",
  interrupted: "Interrupted",
  stopped: "Stopped",
  finished: "Complete",
} satisfies Record<Interview["state"], string>;

type View = { kind: "history" } | { kind: "interview"; target: InterviewTarget; id: string | null };

const initialInterview = { kind: "interview", id: null, target: null } as const;
const minimumPaneSize = 100 / 3;

function ProfileSplit({ mobile, children }: { mobile: boolean; children: ReactNode }) {
  const [layout, setLayout] = useState([50, 50]);
  return (
    <ResizablePanelGroup
      className="flex-1"
      layout={mobile ? [100] : layout}
      onLayoutChange={(next, { reason }) => {
        const [left, right] = next;
        if (mobile || left === undefined || right === undefined) return;
        setLayout(reason === "drag" && Math.abs(left - 50) <= 1 ? [50, 50] : next);
      }}
    >
      {children}
    </ResizablePanelGroup>
  );
}

function HistoryRow({ item, onOpen }: { item: Interview; onOpen: () => void }) {
  const title = useRef<HTMLSpanElement>(null);
  return (
    <TextTooltip
      text={item.topic}
      shouldOpen={() => !!title.current && title.current.scrollWidth > title.current.clientWidth}
    >
      <Button variant="ghost" size="list-row" onClick={onOpen}>
        <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-0.5 py-2 text-start">
          <span ref={title} className="truncate">
            {item.topic}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 font-normal text-muted-foreground-strong">
            <span>{item.paused ? "Research paused" : states[item.state]}</span>
            <time className="tabular-nums" dateTime={new Date(item.updatedAt).toISOString()}>
              <LocalDateText value={item.updatedAt} dateOnly medium />
            </time>
          </span>
        </span>
        <ChevronRightIcon aria-hidden="true" className="text-muted-foreground rtl:rotate-180" />
      </Button>
    </TextTooltip>
  );
}

export function ProfileWorkspace() {
  // The navigation rail and an interview leave too little room to edit side by side on tablets.
  const mobile = useIsMobile("(max-width: 1023px)");
  const settingsOpen = use(SettingsOpenContext);
  // An untouched desktop panel should not cover Profile on phones.
  const [options, setOptions] = useState<ModelOptions>({});
  const hiddenModels = useHiddenModels();
  if (options.model && hiddenModels.has(options.model)) setOptions({});
  const [activeView, setView] = useState<View | null>(null);
  const view = activeView ?? (mobile ? null : initialInterview);
  const trigger = useRef<HTMLElement | null>(null);
  const historyTitle = useRef<HTMLHeadingElement>(null);
  const client = useQueryClient();
  const topics = useQuery({
    queryKey: ["interviews", "topics"],
    queryFn: ({ signal }) => localRequest(interviewSchema.array(), "/api/interviews", { signal }),
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.some((item) => item.state === "running") ? 2000 : false,
  });
  const all = topics.data ?? [];
  const latest = all.reduce((rev, item) => Math.max(rev, item.profileRevision), 0);
  const running = all.some((item) => item.state === "running");
  const historyIcon = running ? (
    <LoaderCircleIcon
      aria-hidden="true"
      data-icon="inline-start"
      className="motion-safe:animate-spin"
    />
  ) : (
    <HistoryIcon aria-hidden="true" data-icon="inline-start" />
  );
  useEffect(() => {
    if (view?.kind === "history") historyTitle.current?.focus({ preventScroll: true });
  }, [view]);
  useEffect(() => {
    if (latest > (client.getQueryData(profileQuery.queryKey)?.revision ?? 0))
      void client.invalidateQueries({ queryKey: profileQuery.queryKey });
  }, [client, latest]);
  function open(next: View) {
    if (!view && document.activeElement instanceof HTMLElement)
      trigger.current = document.activeElement;
    setView(next);
  }
  const close = useCallback(() => {
    setView(null);
    const id = view?.kind === "interview" ? view.target?.id : null;
    requestAnimationFrame(() => {
      const target = id ? document.getElementById("profile-" + id) : null;
      const origin = trigger.current?.isConnected
        ? trigger.current
        : document.getElementById("workspace-heading");
      (target ?? origin)?.focus();
    });
  }, [view]);
  const jump = useCallback(
    (id: string) => {
      const target = document.getElementById("profile-" + id);
      if (!target) return;
      if (mobile) setView(null);
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
      });
    },
    [mobile],
  );
  const header = view && (
    <div className="@container/actions flex shrink-0 flex-wrap items-center justify-between gap-1 px-3 pt-1 pb-3 max-lg:py-2.5">
      <h2
        ref={historyTitle}
        tabIndex={-1}
        className="text-sm font-semibold outline-ring focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {view.kind === "history" ? "History" : "Interview"}
      </h2>
      <div className="ms-auto flex min-w-0 flex-wrap items-center gap-1">
        {view.kind === "history" ? (
          <Button
            variant="muted-ghost"
            onClick={() => open({ kind: "interview", id: null, target: null })}
          >
            <MessageSquarePlusIcon aria-hidden="true" data-icon="inline-start" />
            Interview
          </Button>
        ) : (
          <Button
            variant="muted-ghost"
            onClick={() => open({ kind: "history" })}
            aria-describedby={running ? "interview-status" : undefined}
          >
            {historyIcon}
            History
          </Button>
        )}
        {mobile && (
          <Button size="icon" variant="ghost" aria-label="Close interview panel" onClick={close}>
            <XIcon aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
  const historyList = view?.kind === "history" && (
    <ScrollArea centerContent={topics.isSuccess && !all.length}>
      <div className="flex min-w-0 flex-col gap-1 p-2">
        {topics.isError ? (
          <div role="alert" className="space-y-2 p-2">
            <p>Couldn’t load your interviews.</p>
            <Button variant="outline" onClick={() => void topics.refetch()}>
              Retry loading interviews
            </Button>
          </div>
        ) : topics.isPending ? (
          <output className="p-2 text-muted-foreground">Loading interviews…</output>
        ) : (
          !all.length && (
            <Empty size="compact">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HistoryIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>No interviews yet</EmptyTitle>
                <EmptyDescription>
                  Start an interview to save your conversation here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )
        )}
        {all.map((item) => (
          <HistoryRow
            key={item.id}
            item={item}
            onOpen={() => open({ kind: "interview", id: item.id, target: null })}
          />
        ))}
      </div>
    </ScrollArea>
  );
  // Keep the interview state above the two different layout trees when the viewport changes.
  function renderFrame(content: ReactNode) {
    return mobile ? (
      <Sheet
        open={!!view && !settingsOpen}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <SheetContent size="wide" showCloseButton={false}>
          <SheetTitle className="sr-only">
            {view?.kind === "history" ? "History" : "Profile interview"}
          </SheetTitle>
          {header}
          {content}
        </SheetContent>
      </Sheet>
    ) : (
      view && (
        <>
          <ResizableHandle aria-label="Resize profile and interview" />
          <ResizablePanel defaultSize={50} minSize={minimumPaneSize} className="flex flex-col">
            <aside
              aria-label="Profile interview"
              onFocusCapture={() => {
                if (!activeView) setView(initialInterview);
              }}
              className="flex min-h-0 min-w-0 flex-1 flex-col overflow-clip overscroll-none text-xs/relaxed"
            >
              {header}
              {content}
            </aside>
          </ResizablePanel>
        </>
      )
    );
  }
  return (
    <ProfileSplit mobile={mobile}>
      <ResizablePanel minSize={minimumPaneSize} className="flex flex-col">
        {running && (
          <span hidden id="interview-status">
            Interview in progress
          </span>
        )}
        <ProfileEditor onInterview={(target) => open({ kind: "interview", id: null, target })} />
        {mobile && (
          <Button
            variant="outline"
            className="mx-1 mt-2"
            onClick={() => open({ kind: "interview", id: null, target: null })}
            aria-describedby={running ? "interview-status" : undefined}
          >
            {running ? (
              historyIcon
            ) : (
              <MessageSquarePlusIcon aria-hidden="true" data-icon="inline-start" />
            )}
            Interview
          </Button>
        )}
      </ResizablePanel>
      {view?.kind === "interview" ? (
        <InterviewPanel
          key={view.id ?? view.target?.id ?? "new"}
          focusOnOpen={view !== initialInterview}
          initialId={view.id}
          options={options}
          onOptionsChange={setOptions}
          target={view.target}
          jump={jump}
          renderFrame={renderFrame}
        />
      ) : (
        renderFrame(historyList)
      )}
    </ProfileSplit>
  );
}
