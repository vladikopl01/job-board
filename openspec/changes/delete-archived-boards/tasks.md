## Storage and API

- [x] Guard permanent deletion with local request validation and an archived-only SQLite transaction.

## Board detail

- [x] Add Delete beside Restore with confirmation, retry feedback, cache updates, and navigation to the archive.
- [x] Document the permanent deletion action in the Boards guide.

## Verification

- [x] Verify storage rollback, active-board rejection, and removal of retained records with temporary SQLite fixtures.
- [x] Verify the detail interaction and run formatting, lint, type checking, and the test suite.
