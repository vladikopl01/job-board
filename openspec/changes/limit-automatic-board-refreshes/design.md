## Context

The root refresh provider requests indexing on each full workspace load. SQLite already stores the start of each refresh attempt and the last successful index time. The server persists work before a post-response coordinator claims it.

## Goals

Make the minimum age a single workspace preference. Evaluate it at the existing browser entry point so a workspace can catch up while the local server stays running.

## Decisions

### Scheduling

Use the latest started task's timestamp. A manual or failed attempt consumes the same automatic interval as a successful automatic attempt. A task cancelled before it starts has made no provider request. Use elapsed hours for the cutoff so days have a fixed 24-hour duration. Keep the existing successful-index timestamp for board feedback.

Evaluate eligibility and enqueue in the same SQLite transaction. Existing queued or running work coalesces onto its persisted task, and due work follows the normal provider cooldown. The entry point still wakes the existing coordinator when the batch creates zero tasks so it can recover queued work or expire stale leases.

### Settings

Store the entered amount and unit in one workspace row so Settings restores the user's choice. An absent row resolves to one day. Read and save through a local settings route with the existing JSON mutation guard and shared validation. Saving the preference updates only that row. Load the control when Settings opens.

## Risks / Trade-offs

- Multiple tabs can open together. SQLite's immediate transaction and the existing queue uniqueness constraint keep one active task per board.
- After a failed attempt, the board waits for the configured interval on automatic opens. The manual Refresh action permits earlier retry when the provider allows it.

## Migration Plan

Apply the additive settings table migration with `pnpm db:migrate`. Existing boards, postings, and task records continue to supply refresh history. Verify both fresh setup and upgrade using temporary databases. An application rollback can leave the added table in place.
