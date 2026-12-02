## Why

Tracked board links can move or be entered incorrectly. Users need to edit a board's name and URL together from its existing management controls.

## What Changes

- Replace Rename with Update on active boards. Reuse the Add board dialog with the saved URL and name filled in.
- Save both fields together. An equivalent URL keeps the existing index. A different source preserves the previous source in Archived and queues indexing for the updated board.

## Capabilities

### Modified Capabilities

- `company-board-tracking` supports updates to a board's name and source.
- `local-discovery` uses Update in board detail headers.

## Impact

Board management forms, the local Boards API, SQLite source and index data, and the existing refresh queue.
