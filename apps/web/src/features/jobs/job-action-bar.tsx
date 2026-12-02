import { CheckCheckIcon, CheckIcon, MailIcon, MailOpenIcon } from "lucide-react";

import {
  ActionBar,
  ActionBarClose,
  ActionBarGroup,
  ActionBarItem,
  ActionBarSelectionClear,
  ActionBarSelectionCount,
} from "@/components/ui/action-bar";

import type { ReadStateInput } from "./schemas";

export function JobActionBar({
  pageIds,
  selectedIds,
  disabled,
  readPending,
  onSelect,
  onClear,
  onRead,
  onDone,
}: {
  pageIds: string[];
  selectedIds: string[];
  disabled: boolean;
  readPending: boolean;
  onSelect: (ids: string[]) => void;
  onClear: () => void;
  onRead: (change: ReadStateInput) => void;
  onDone?: (() => void) | undefined;
}) {
  const allSelected = selectedIds.length === pageIds.length;
  return (
    <ActionBar
      aria-label="Selected jobs"
      onKeyDownCapture={(event) => {
        // Focusable disabled buttons consume keydown before the document listener.
        if (event.key !== "Escape" || readPending) return;
        event.preventDefault();
        (onDone ?? onClear)();
      }}
    >
      <ActionBarSelectionCount>{selectedIds.length} selected</ActionBarSelectionCount>
      <ActionBarSelectionClear disabled={disabled} onClick={onClear} />
      <ActionBarItem
        aria-label="Select all jobs on this page"
        aria-pressed={allSelected}
        disabled={disabled}
        onClick={() => onSelect(pageIds)}
      >
        <CheckCheckIcon aria-hidden="true" data-icon="inline-start" />
        Select all
      </ActionBarItem>
      <ActionBarGroup>
        <ActionBarItem
          aria-label="Mark read for selected jobs"
          disabled={disabled}
          onClick={() => onRead({ ids: selectedIds, read: true })}
        >
          <MailOpenIcon aria-hidden="true" data-icon="inline-start" />
          Mark read
        </ActionBarItem>
        <ActionBarItem
          aria-label="Mark unread for selected jobs"
          disabled={disabled}
          onClick={() => onRead({ ids: selectedIds, read: false })}
        >
          <MailIcon aria-hidden="true" data-icon="inline-start" />
          Mark unread
        </ActionBarItem>
        {onDone ? (
          <ActionBarClose className="ms-auto" disabled={readPending} onClick={onDone}>
            <CheckIcon aria-hidden="true" data-icon="inline-start" />
            Done
          </ActionBarClose>
        ) : null}
      </ActionBarGroup>
    </ActionBar>
  );
}
