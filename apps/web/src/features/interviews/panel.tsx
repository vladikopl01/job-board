"use client";
import type { ModelOptions } from "@job-board/ai-codex/options";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpIcon,
  MessageSquarePlusIcon,
  CheckCheckIcon,
  CompassIcon,
  PlayIcon,
  RotateCcwIcon,
  SearchIcon,
  SkipForwardIcon,
  CircleAlertIcon,
  ChevronDownIcon,
  FilesIcon,
  LightbulbIcon,
  SquareIcon,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { RequestMessage } from "@/components/inline-command";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { MentionInput } from "@/components/ui/mention-input";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { IndexApiError, localRequest, indexErrorMessage } from "@/features/jobs/api";
import { activeProfile } from "@/features/profile/repositories";
import { profileQuery, useProfileChange } from "@/features/profile/queries";
import { SourceTextProvider } from "@/features/sources/source-text";
import { mentionOption } from "@/features/sources/mention-option";
import { mentionSelection, sourceMentions } from "@/features/sources/mentions";
import { repositoryFor } from "@/features/profile/repositories";
import { SourceManager, useSourceDraft } from "@/features/sources/source-manager";
import { interviewDetail, type InterviewCommand } from "./schemas";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TextTooltip } from "@/components/ui/tooltip";
import { UsagePopover } from "@/features/usage/usage-popover";
import { ModelPicker } from "./model-picker";
import { Timeline } from "./timeline";

export type InterviewTarget = { id: string; label: string } | null;
const endpoint = "/api/interviews";
const detailKey = (id: string | null) => ["interviews", "detail", id];
export function InterviewPanel({
  focusOnOpen,
  options,
  onOptionsChange,
  initialId,
  target,
  jump,
  renderFrame,
}: {
  focusOnOpen: boolean;
  options: ModelOptions;
  onOptionsChange: (next: ModelOptions) => void;
  initialId: string | null;
  target: InterviewTarget;
  jump: (id: string) => void;
  renderFrame: (content: ReactNode) => ReactNode;
}) {
  const client = useQueryClient();
  const [id, setId] = useState(initialId);
  const [tool, setTool] = useState<"sources" | "suggestions" | null>(null);
  const noticeId = useId();
  const errorId = useId();
  const profile = useQuery({ ...profileQuery, select: activeProfile }).data;
  const sourceDraft = useSourceDraft(profile?.hiddenRepositories);
  const suggestionsId = useId();
  const review = useRef<HTMLButtonElement>(null);
  const { sourceIds } = sourceDraft;
  const selection = options.model || options.reasoning ? options : undefined;
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const [composer, setComposer] = useState<HTMLDivElement | null>(null);
  const mentions = useMemo(
    () =>
      sourceMentions(
        sourceDraft.sources.data ?? [],
        profile?.hiddenRepositories,
        profile?.groups.flatMap((group) => repositoryFor(group.title) ?? []),
      ),
    [sourceDraft.sources.data, profile],
  );
  const mentionItems = useMemo(
    () =>
      mentions.filter((entry) => !sourceDraft.values.omitted.includes(entry.id)).map(mentionOption),
    [mentions, sourceDraft.values.omitted],
  );
  const [mentionIssue, setMentionIssue] = useState("");
  const hide = useProfileChange();
  const detail = useQuery({
    queryKey: detailKey(id),
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => localRequest(interviewDetail, endpoint + "?id=" + id, { signal }),
    refetchInterval: (query) =>
      !query.state.error && query.state.data?.interview.state === "running" ? 1200 : false,
  });
  const current = detail.data?.interview;
  const suggestions =
    detail.data?.suggestions.filter(
      (item) => !item.repository || !profile?.hiddenRepositories.includes(item.repository),
    ) ?? [];
  const targetId = current?.targetId ?? target?.id ?? null;
  const selected =
    profile?.statements.find((item) => item.id === targetId) ??
    profile?.sections.find((item) => item.id === targetId) ??
    profile?.groups.find((item) => item.id === targetId);
  const label = selected
    ? "text" in selected
      ? selected.text
      : selected.title
    : profile
      ? "Entry removed"
      : target?.label;
  const mutation = useMutation({
    mutationFn: (command: InterviewCommand) =>
      localRequest(interviewDetail, endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      }),
    retry: false,
    onSuccess: async (data, command) => {
      await client.cancelQueries({ queryKey: detailKey(command.id) });
      client.setQueryData(detailKey(command.id), data);
      setId(command.id);
      if ("text" in command) {
        setDraft((value) => (value.trim() === command.text ? "" : value));
        setTool(null);
        if (command.action === "research") field.current?.focus({ preventScroll: true });
      }
      if (command.action === "accept" || command.action === "dismiss") {
        if (data.suggestions.length) {
          review.current?.focus({ preventScroll: true });
        } else {
          setTool(null);
          field.current?.focus({ preventScroll: true });
        }
      }
      if (command.action === "accept")
        void client.invalidateQueries({ queryKey: profileQuery.queryKey });
    },
    onSettled: (_, error) => {
      void client.invalidateQueries({ queryKey: ["interviews", "topics"] });
      if (error && id) void client.invalidateQueries({ queryKey: detailKey(id) });
    },
  });
  const version = current?.version ?? 0;
  const busy = mutation.isPending;
  const running = current?.state === "running";
  const finished = current?.state === "finished";
  const canWrite = !running || current?.task === "research";
  const steering = running && current.task === "research";
  const currentRevision = current?.profileRevision ?? 0;
  useEffect(() => {
    if (currentRevision > (client.getQueryData(profileQuery.queryKey)?.revision ?? 0))
      void client.invalidateQueries({ queryKey: profileQuery.queryKey });
  }, [client, currentRevision]);
  useEffect(() => {
    if (!running && version > 0) {
      void client.invalidateQueries({ queryKey: ["agent-usage"] });
      void client.invalidateQueries({ queryKey: ["interviews", "topics"] });
      void client.invalidateQueries({ queryKey: ["storage"] });
    }
  }, [client, version, running]);
  const composerReady = !id || !!current;
  useEffect(() => {
    if (focusOnOpen && composerReady) field.current?.focus({ preventScroll: true });
  }, [composerReady, focusOnOpen]);
  const pending = useRef<InterviewCommand | null>(null);
  function submit(action: "message" | "research", text: string) {
    const scope = mentionSelection(text, mentions, sourceIds, profile?.hiddenRepositories ?? []);
    if (scope.error) {
      setMentionIssue(scope.error);
      field.current?.focus();
      return;
    }
    setMentionIssue("");
    const base = {
      version,
      id: id ?? crypto.randomUUID(),
      requestId: crypto.randomUUID(),
      targetId,
      text: text.trim(),
      options: selection,
      sourceIds: scope.ids?.length ? scope.ids : sourceIds,
    };
    const old = pending.current;
    // Reuse a lost response's identity so a second click cannot purchase the same turn twice.
    const command: InterviewCommand =
      old &&
      "text" in old &&
      old.action === action &&
      old.version === version &&
      old.text === base.text &&
      old.sourceIds?.join() === base.sourceIds.join() &&
      old.options?.model === selection?.model &&
      old.options?.reasoning === selection?.reasoning
        ? old
        : { ...base, action };
    pending.current = command;
    mutation.mutate(command);
  }
  if (detail.error instanceof IndexApiError && detail.error.code === "INTERVIEW_CONFLICT")
    return renderFrame(<output className="p-4">{detail.error.message}</output>);
  if (id && !current)
    return renderFrame(
      <div className="p-4">
        {detail.isError ? (
          <div role="alert">
            <RequestMessage>{indexErrorMessage(detail.error)}</RequestMessage>
            <Button variant="link" onClick={() => void detail.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <output>Opening interview…</output>
        )}
      </div>,
    );
  const missingSources =
    sourceDraft.sources.isError && !sourceDraft.sources.data && tool !== "sources" && !finished;
  const showControls =
    missingSources ||
    !!current?.paused ||
    (!running && !!current?.detail) ||
    current?.state === "interrupted" ||
    detail.isError ||
    mutation.isError ||
    hide.isError;
  return renderFrame(
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col">
        {targetId && (
          <details
            open
            className="group/context max-h-1/4 shrink-0 overflow-y-auto overscroll-none border-b bg-muted/40 px-4 py-2"
          >
            <summary className="flex min-h-6 cursor-pointer items-center justify-between gap-2 font-medium outline-ring focus-visible:outline-2">
              Selected context
              <ChevronDownIcon
                aria-hidden="true"
                className="size-3.5 group-open/context:rotate-180"
              />
            </summary>
            <p className="pt-1 whitespace-pre-wrap wrap-anywhere text-muted-foreground-strong">
              {label}
            </p>
          </details>
        )}
        {id ? (
          <SourceTextProvider sources={mentions}>
            <Timeline
              id={id}
              version={version}
              jump={jump}
              activity={running ? current.detail : null}
            />
          </SourceTextProvider>
        ) : (
          <ScrollArea centerContent>
            <Empty size="compact">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessageSquarePlusIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{target ? "What was your role?" : "What did you work on?"}</EmptyTitle>
                <EmptyDescription>
                  {target
                    ? "Describe one decision you made and what changed."
                    : "Describe a project or start an interview for a guided question."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </ScrollArea>
        )}
        <ScrollArea
          className={showControls ? "max-h-[65%] flex-none" : "hidden"}
          render={<section />}
          aria-label="Interview controls"
        >
          <div className="flex min-w-0 flex-col gap-2 px-3 py-3 text-xs/relaxed [@media(height<28rem)]:py-1.5">
            {missingSources && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-1">
                Sources unavailable. Messages will use your profile only.
                <Button variant="outline" onClick={() => void sourceDraft.sources.refetch()}>
                  Retry loading sources
                </Button>
              </div>
            )}
            {current?.state === "interrupted" ? (
              <Alert variant="destructive">
                <CircleAlertIcon aria-hidden="true" />
                <AlertDescription id={errorId}>
                  {current.detail || "The reply was interrupted. Try again."}
                </AlertDescription>
              </Alert>
            ) : !running && current?.detail ? (
              <output className="wrap-anywhere text-muted-foreground-strong">
                {current.detail}
              </output>
            ) : null}
            {current?.paused && (
              <p className="wrap-anywhere text-muted-foreground-strong">{current.paused}</p>
            )}
            {detail.isError && (
              <Button variant="outline" onClick={() => void detail.refetch()}>
                Retry checking progress
              </Button>
            )}
            {hide.error && (
              <p role="alert" className="text-destructive">
                <RequestMessage>{hide.error.message}</RequestMessage>
              </p>
            )}
            {mutation.error && (
              <p role="alert" className="wrap-anywhere text-destructive">
                <RequestMessage>{indexErrorMessage(mutation.error)}</RequestMessage>
              </p>
            )}
          </div>
        </ScrollArea>
      </div>
      {!id && (
        <p
          id={noticeId}
          className="mx-auto max-w-prose px-4 py-2 text-center text-xs/relaxed text-balance text-muted-foreground"
        >
          Interviews use your Codex allowance and may send messages, profile details, selected links
          and source excerpts to OpenAI.
        </p>
      )}
      <Collapsible
        open={tool === "sources"}
        onOpenChange={(open) => setTool(open ? "sources" : null)}
        className="@container/actions mx-3 mt-1 mb-3 flex min-h-0 flex-col rounded-lg border bg-muted/30 [@media(height<28rem)]:mb-1.5"
      >
        <fieldset
          aria-label="Interview actions"
          className="flex min-w-0 shrink-0 flex-wrap items-center gap-1 p-1"
        >
          {(!finished || suggestions.length > 0) && (
            <div className="flex flex-wrap items-center gap-1">
              {!finished && (
                <CollapsibleTrigger render={<Button type="button" variant="muted-ghost" />}>
                  <FilesIcon
                    aria-hidden="true"
                    data-icon="inline-start"
                    className="@max-[22rem]/actions:hidden"
                  />
                  Sources
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out group-aria-expanded/button:rotate-180"
                  />
                </CollapsibleTrigger>
              )}
              {tool === "sources" && !finished && !running && sourceIds.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  aria-describedby={id ? undefined : noticeId}
                  onClick={() => submit("research", draft)}
                >
                  <SearchIcon
                    aria-hidden="true"
                    data-icon="inline-start"
                    className="@max-[22rem]/actions:hidden"
                  />
                  <span>
                    Research <span className="@max-[19.5rem]/actions:sr-only">sources</span>
                  </span>
                </Button>
              )}
              {suggestions.length > 0 && (
                <Button
                  ref={review}
                  variant="muted-ghost"
                  size="responsive-icon"
                  aria-controls={suggestionsId}
                  aria-expanded={tool === "suggestions"}
                  onClick={() => setTool(tool === "suggestions" ? null : "suggestions")}
                >
                  <LightbulbIcon aria-hidden="true" data-icon="inline-start" />
                  <span>Suggestions ({suggestions.length})</span>
                </Button>
              )}
            </div>
          )}
          {id && current && (
            <div className="ms-auto flex flex-wrap items-center justify-end gap-1">
              {!running && current.paused && (
                <Button
                  aria-label="Resume research"
                  size="responsive-icon"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    mutation.mutate({
                      id,
                      version,
                      action: "resume",
                      options: selection,
                      requestId: crypto.randomUUID(),
                    })
                  }
                >
                  <PlayIcon aria-hidden="true" data-icon="inline-start" />
                  <span>Resume research</span>
                </Button>
              )}
              {current.state === "interrupted" && (
                <TextTooltip text="Retry">
                  <Button
                    aria-label="Retry"
                    aria-describedby={errorId}
                    size="icon"
                    variant="muted-ghost"
                    disabled={busy}
                    onClick={() =>
                      mutation.mutate({
                        id,
                        version,
                        action: "retry",
                        sourceIds,
                        options: selection,
                        requestId: crypto.randomUUID(),
                      })
                    }
                  >
                    <RotateCcwIcon aria-hidden="true" />
                  </Button>
                </TextTooltip>
              )}
              {!running && !finished && (
                <>
                  {current.readyToFinish ? (
                    <Button
                      aria-label="Keep exploring"
                      size="responsive-icon"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        submit("message", "Keep exploring another specific contribution.")
                      }
                    >
                      <CompassIcon aria-hidden="true" data-icon="inline-start" />
                      <span>Keep exploring</span>
                    </Button>
                  ) : (
                    <TextTooltip text="Skip question">
                      <Button
                        aria-label="Skip question"
                        size="icon"
                        variant="muted-ghost"
                        disabled={busy}
                        onClick={() =>
                          submit("message", "Skip this question and move to another topic.")
                        }
                      >
                        <SkipForwardIcon aria-hidden="true" />
                      </Button>
                    </TextTooltip>
                  )}
                  <TextTooltip text="Finish interview">
                    <Button
                      aria-label="Finish interview"
                      size="icon"
                      variant="muted-ghost"
                      disabled={busy}
                      onClick={() => mutation.mutate({ id, version, action: "finish" })}
                    >
                      <CheckCheckIcon aria-hidden="true" />
                    </Button>
                  </TextTooltip>
                </>
              )}
              {finished && <span className="text-muted-foreground">Interview complete</span>}
            </div>
          )}
        </fieldset>
        {!finished && (
          // Measure the list at natural height before flex constrains it to the available space.
          <CollapsiblePanel
            keepMounted
            className="flex h-(--collapsible-panel-height) min-h-0 flex-col overflow-clip motion-safe:transition-[height,opacity] motion-safe:duration-200 motion-safe:ease-out data-starting-style:block data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0"
          >
            <ScrollArea
              className="max-h-[min(36dvh,20rem)] flex-auto"
              render={<section />}
              aria-label="Interview sources"
            >
              <div className="min-w-0 px-3 pt-1 pb-3">
                <SourceManager
                  draft={sourceDraft}
                  researching={steering}
                  onCopyAdded={(token) => {
                    setMentionIssue("");
                    setDraft((value) =>
                      value.trim()
                        ? value.trimEnd() + "\nLinkedIn copy " + token
                        : "Review my LinkedIn profile from " + token + " ",
                    );
                    setTool(null);
                    requestAnimationFrame(() => field.current?.focus());
                  }}
                />
              </div>
            </ScrollArea>
          </CollapsiblePanel>
        )}
        <ScrollArea
          className={
            tool === "suggestions" && suggestions.length
              ? "max-h-[min(40dvh,22rem)] flex-auto"
              : "hidden"
          }
        >
          {id && suggestions.length > 0 && (
            <ul
              id={suggestionsId}
              hidden={tool !== "suggestions"}
              className="divide-y px-3"
              aria-label="Suggested changes"
            >
              {suggestions.map((item) => (
                <li key={item.id} className="space-y-2 py-2">
                  <p id={item.id} className="wrap-anywhere">
                    {item.description}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant="outline"
                      aria-describedby={item.id}
                      disabled={busy}
                      onClick={() =>
                        mutation.mutate({ id, version, action: "accept", suggestionId: item.id })
                      }
                    >
                      Accept
                    </Button>
                    <Button
                      variant="ghost"
                      aria-describedby={item.id}
                      disabled={busy}
                      onClick={() =>
                        mutation.mutate({ id, version, action: "dismiss", suggestionId: item.id })
                      }
                    >
                      Dismiss
                    </Button>
                    {item.repository && (
                      <Button
                        variant="muted-ghost"
                        disabled={hide.isPending || busy}
                        aria-describedby={item.id}
                        onClick={() => {
                          if (item.repository)
                            hide.mutate({
                              action: "hideRepository",
                              repository: item.repository,
                            });
                        }}
                      >
                        Hide repository
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
        {!finished && (
          <form
            className="-m-px shrink-0"
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy && !sourceDraft.sources.isPending && canWrite && draft.trim())
                submit("message", draft);
            }}
          >
            {mentionIssue && (
              <p role="alert" className="px-2 py-1 text-xs wrap-anywhere text-destructive">
                {mentionIssue}
              </p>
            )}
            <InputGroup ref={setComposer}>
              <MentionInput
                anchor={composer}
                items={mentionItems}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.defaultPrevented &&
                    !event.currentTarget.hasAttribute("data-open") &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                ref={field}
                name="message"
                aria-label="Interview message"
                aria-describedby={id ? undefined : noticeId}
                value={draft}
                onValueChange={(value) => {
                  setMentionIssue("");
                  setDraft(value);
                }}
                maxLength={8000}
                readOnly={busy}
                className="max-h-[min(8rem,22dvh)] min-h-[min(4rem,16dvh)] [@media(height<28rem)]:max-h-12 [@media(height<28rem)]:min-h-9"
                placeholder={steering ? "Direct the research…" : "Add details or ask a question…"}
              />
              <InputGroupAddon align="block-end" className="flex-wrap">
                <div className="-ms-1 @max-[28rem]/actions:me-auto">
                  <UsagePopover compact model={options.model} />
                </div>
                <div className="me-auto flex min-w-0 flex-wrap items-center gap-0.5 @max-[28rem]/actions:order-first @max-[28rem]/actions:-ms-1 @max-[28rem]/actions:basis-full">
                  <ModelPicker
                    value={options}
                    onChange={onOptionsChange}
                    disabled={busy || running}
                  />
                </div>
                {!id && !draft.trim() ? (
                  <Button
                    type="button"
                    disabled={busy || sourceDraft.sources.isPending}
                    aria-describedby={noticeId}
                    onClick={() =>
                      submit("message", "Start a guided interview about my experience.")
                    }
                  >
                    Start interview
                  </Button>
                ) : (
                  (!running || (steering && draft.trim())) && (
                    <Button
                      type="submit"
                      disabled={busy || sourceDraft.sources.isPending || !draft.trim()}
                      variant={running ? "outline" : "default"}
                    >
                      Send
                      <ArrowUpIcon aria-hidden="true" data-icon="inline-end" />
                    </Button>
                  )
                )}
                {running && id && (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => mutation.mutate({ id, version, action: "stop" })}
                  >
                    <SquareIcon
                      aria-hidden="true"
                      data-icon="inline-start"
                      fill="currentColor"
                      strokeWidth={0}
                    />
                    Stop
                  </Button>
                )}
              </InputGroupAddon>
            </InputGroup>
          </form>
        )}
      </Collapsible>
    </div>,
  );
}
