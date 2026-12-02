## Context

Job and refresh queries associate records with a board ID and read source metadata from that board. Updating source fields without moving the prior index would attribute saved jobs to the new source.

## Decisions

- Use one board form for Add and Update. Share URL validation, paste cleanup, dialog focus, and retry behavior. Update starts with the saved values and requires a company name.
- Extend the existing guarded PATCH route. Compare canonical sources before making storage changes and check uniqueness in the immediate write transaction.
- Keep the current board ID. For a different source, retain the previous source as an archived board with its postings and refresh history. Cancel old work, clear the active board's refresh summary, and queue a new refresh in the same transaction. Use the existing schema and generation fence.
- Start refresh coordination after the confirmed response, and update board, job, and refresh queries from local storage.

## Verification

Test equivalent and different sources, duplicate rejection, rollback, retained posting identity and read state, and stale refresh claims in temporary SQLite. Exercise the prefilled modal, cancellation, retry, and confirmed save through the detail and collection clients.
