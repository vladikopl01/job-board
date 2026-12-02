## Design

Keep selected IDs in the Boards client and scope them to the current table page and query. Use the table's existing row selection state and the installed checkbox. Compose an inline action group into the pagination footer.

Send selected active IDs through the existing refresh batch endpoint. Apply archive and restore through the existing board PATCH endpoint for each eligible ID and update the board cache together from confirmed responses. Keep boards that failed to change selected for retry.

## Verification

Exercise page selection and keyboard activation, controls in the footer, mixed active and archived selections, and a partial archive failure. Verify selected refreshes only enqueue the requested active boards in temporary SQLite.
