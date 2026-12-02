## Why

Each app open can fetch every active board again, even after a refresh finished moments earlier. Use the existing refresh history to limit repeated provider requests.

## What Changes

- On app open or reload, refresh active boards whose last attempt started at least one day ago by default. Boards with no previous attempt are also due.
- Let the user save the minimum age in Settings using a number and an Hours or Days selector.
- Run manual refresh and first indexing on demand through the existing queue. App open also resumes work already in the queue.

## Capabilities

### Modified Capabilities

- `board-refresh` applies a workspace preference to automatic scheduling and retains provider cooldowns and queue recovery.

## Impact

The app-open scheduler, local Settings API, sidebar Settings popover, and an additive SQLite migration.
