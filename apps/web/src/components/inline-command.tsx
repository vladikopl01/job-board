"use client";

import { announce } from "@ui-sdk/core";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { TextTooltip } from "@/components/ui/tooltip";
import { migrationCommand } from "@/lib/storage-update";

export function InlineCommand({ command }: { command: string }) {
  const code = useRef<HTMLElement>(null);
  const [feedback, setFeedback] = useState<"copied" | "blocked" | null>(null);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), feedback === "copied" ? 1600 : 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setFeedback("copied");
      announce("Command copied");
    } catch {
      if (code.current) window.getSelection()?.selectAllChildren(code.current);
      setFeedback("blocked");
      announce("Copy unavailable. Copy the selected command manually.");
    }
  }

  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md border bg-muted ps-1.5 align-middle text-foreground">
      <code ref={code} dir="ltr" className="min-w-0 font-mono text-xs wrap-anywhere select-all">
        {command}
      </code>
      <TextTooltip
        text={
          feedback === "copied"
            ? "Copied"
            : feedback === "blocked"
              ? "Copy manually"
              : "Copy command"
        }
      >
        <Button
          type="button"
          size="icon-sm"
          variant="muted-ghost"
          aria-label={"Copy " + command}
          onClick={() => void copy()}
        >
          {feedback === "copied" ? (
            <CheckIcon aria-hidden="true" />
          ) : (
            <CopyIcon aria-hidden="true" />
          )}
        </Button>
      </TextTooltip>
    </span>
  );
}

// Keep API errors readable as plain text. Only offer to copy a command the app supplies.
export function RequestMessage({ children: message }: { children: string }) {
  const start = message.indexOf(migrationCommand);
  if (start === -1) return message;
  return (
    <span className="min-w-0">
      {message.slice(0, start)}
      <InlineCommand command={migrationCommand} />
      {message.slice(start + migrationCommand.length)}
    </span>
  );
}
