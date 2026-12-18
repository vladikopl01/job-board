"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ActionBar, ActionBarItem } from "@/components/ui/action-bar";
import {
  createTooltipController,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { localRequest } from "@/features/jobs/api";
import { requestPreview, type Message } from "./schemas";
import styles from "./request-navigator.module.css";

function Preview({
  id,
  sequence,
  number,
  messages,
  hasNext,
}: {
  id: string;
  sequence: number;
  number: number;
  messages: Message[];
  hasNext: boolean;
}) {
  const index = messages.findIndex((m) => m.sequence === sequence);
  const request = messages[index];
  const next = messages.findIndex(
    (m) => m.sequence > sequence && (m.startsTurn || m.role === "candidate"),
  );
  if (request && (!hasNext || next >= 0)) {
    const reply = messages
      .slice(index + 1, next < 0 ? undefined : next)
      .findLast((m) => m.role === "interviewer" || m.durationMs !== null);
    return <Excerpt request={request.text} reply={reply?.text} />;
  }
  return <SavedPreview id={id} sequence={sequence} number={number} />;
}

function SavedPreview({ id, sequence, number }: { id: string; sequence: number; number: number }) {
  const { data } = useQuery({
    queryKey: ["interviews", id, "preview", sequence],
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) =>
      localRequest(
        requestPreview,
        "/api/interviews?" + new URLSearchParams({ id, page: "preview", at: String(sequence) }),
        { signal },
      ),
  });
  return <Excerpt request={data?.request || "Request " + number} reply={data?.reply} />;
}

function Excerpt({ request, reply }: { request: string; reply: string | null | undefined }) {
  return (
    <>
      <span className="truncate font-medium">{request}</span>
      {reply && <span className="line-clamp-3 text-muted-foreground">{reply}</span>}
    </>
  );
}

export function RequestNavigator({
  id,
  requests,
  messages,
  hasNext,
  current,
  onJump,
}: {
  id: string;
  requests: number[];
  messages: Message[];
  hasNext: boolean;
  current: number | undefined;
  onJump: (sequence: number) => void;
}) {
  const [tip] = useState(createTooltipController<number>);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = rail.current;
    const mark = bar?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!bar || !mark || bar.matches(":hover, :focus-within")) return;
    if (
      mark.offsetTop < bar.scrollTop ||
      mark.offsetTop + mark.offsetHeight > bar.scrollTop + bar.clientHeight
    )
      bar.scrollTop = mark.offsetTop - (bar.clientHeight - mark.offsetHeight) / 2;
  }, [current]);
  return (
    <>
      <ActionBar
        ref={rail}
        orientation="vertical"
        aria-label="Conversation requests"
        className="relative my-auto max-h-full"
      >
        {requests.map((seq, index) => (
          <TooltipTrigger
            key={seq}
            controller={tip}
            payload={seq}
            render={
              <ActionBarItem
                className={styles.marker ?? ""}
                variant="marker"
                size="marker"
                aria-label={"Go to request " + (index + 1)}
                aria-current={seq === current ? "location" : undefined}
                onClick={() => onJump(seq)}
              >
                <span
                  aria-hidden="true"
                  className="h-0.5 w-2 origin-left rounded-full bg-foreground rtl:origin-right"
                />
              </ActionBarItem>
            }
          />
        ))}
      </ActionBar>
      <Tooltip controller={tip} type="description">
        <TooltipContent<number> variant="preview" side="right">
          {({ payload }) =>
            payload !== undefined &&
            payload !== null && (
              <Preview
                messages={messages}
                hasNext={hasNext}
                id={id}
                sequence={payload}
                number={requests.indexOf(payload) + 1}
              />
            )
          }
        </TooltipContent>
      </Tooltip>
    </>
  );
}
