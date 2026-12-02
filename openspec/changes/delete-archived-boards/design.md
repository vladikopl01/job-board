## Context

Postings and refresh tasks reference boards through SQLite foreign keys. Archive already fences in-flight refresh claims and preserves the data for Restore.

## Goals

Extend board detail management with a local, confirmed deletion that works with the existing SQLite schema.

## Decisions

- Use `DELETE /api/boards/[id]` with the existing local JSON mutation guard and an empty JSON object. Return `204` after storage confirms deletion.
- Check archive state and remove the two dependent collections and their board in an immediate transaction. This serializes deletion with Restore. The existing refresh ownership check requires both the task and the board, so old claims cannot commit after deletion.
- Use the installed dialog and button components. Focus Cancel on open, keep confirmation available after errors, and update board, job, and refresh queries after success. Replace the deleted detail URL with `/boards?view=archived`.

## Verification

Use temporary SQLite fixtures to verify active-board rejection, rollback, stale refresh claims, and source reuse. Exercise cancellation, retry, and navigation with the detail component and a stubbed HTTP boundary.
