## Why

Board management needs a way to act on several records directly from the table.

## What Changes

- Add an accessible selection column with a select-all checkbox for the current page.
- Show selected-board actions as ghost buttons alongside pagination with a divider.
- Refresh or archive selected active boards and restore selected archived boards.

## Capabilities

### Modified Capabilities

- `company-board-tracking` supports page-scoped board selection and bulk actions.

## Impact

Boards table, collection footer, local board mutations, and refresh queue selection.
