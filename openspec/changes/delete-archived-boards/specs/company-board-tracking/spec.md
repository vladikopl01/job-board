## ADDED Requirements

### Requirement: Permanent deletion of archived boards
An archived board's detail header SHALL offer Delete beside Restore. Confirmation SHALL identify the board and explain that its retained postings and refresh history will be removed. The local API SHALL allow deletion only while the board is archived and SHALL remove the board, all of its retained postings, and all of its refresh tasks in one transaction.

#### Scenario: Delete an archived board

- **WHEN** the user confirms Delete for an archived board
- **THEN** its board record, postings, and refresh history disappear from the local workspace
- **AND** the app opens the archived boards list
- **AND** adding the same source later creates a new board and initial refresh

#### Scenario: Cancel or fail to delete a board

- **WHEN** the user cancels confirmation or storage fails to complete the deletion
- **THEN** the board and its retained data are preserved
- **AND** a storage failure appears in the confirmation dialog with the option to retry

#### Scenario: Reject an active or unknown board

- **WHEN** a delete request targets an active board or a board that no longer exists
- **THEN** the API reports conflict for an active board and not found for an unknown board
- **AND** no local data is deleted

## MODIFIED Requirements

### Requirement: Reversible archive and restore
The system SHALL archive and restore boards through explicit, idempotent state changes. Archival SHALL remove a board from the active list, hide its postings from Open discovery, cancel or invalidate unfinished refreshes, and preserve its identifier, source, name, creation history, and indexed data. Restoration SHALL reactivate that same record and expose its retained current postings. Neither action SHALL delete data, mark employer postings unavailable, fetch jobs, or start refresh work. A refresh started before archival SHALL NOT commit after an intervening archive/restore transition.

#### Scenario: Archive a board

- **WHEN** the user archives an active board
- **THEN** it leaves the active view and remains available in the archived view
- **AND** its identity and stored data are retained
- **AND** its postings leave Open discovery without being marked unavailable at the employer

#### Scenario: Restore a board

- **WHEN** the user restores an archived board
- **THEN** the original identifier returns to the active view with the same source and company label
- **AND** no new board or job refresh is created
- **AND** its retained current postings become visible in Open while historical postings remain historical

#### Scenario: Repeat the requested state

- **WHEN** an archive or restore request is repeated after that state has already been reached
- **THEN** it succeeds without toggling the board back or replacing its original state-change timestamp

#### Scenario: Archive while refresh is unfinished

- **WHEN** a board with queued or running refresh work is archived
- **THEN** that work cannot commit an index update
- **AND** restoring the board before the old response returns does not make that old work valid again
