## Why

Archived boards still occupy a source slot and retain their postings and refresh history. Users need a way to remove boards they no longer want to keep in the workspace.

## What Changes

- Add a Delete action beside Restore on archived board detail pages.
- After confirmation, permanently remove the board and its local postings and refresh history. Return to the archived boards list after the deletion succeeds.

## Capabilities

### Modified Capabilities

- `company-board-tracking` gains explicit permanent deletion of archived boards.

## Impact

Board details, the local Boards API, and the board, posting, and refresh data in SQLite.
