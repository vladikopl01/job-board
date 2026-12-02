## ADDED Requirements

### Requirement: Update a tracked board
Active board detail pages, list rows and cards SHALL offer Update. Update SHALL open the same board form as Add with the saved name and URL prefilled. It SHALL accept a valid company name and supported board-root URL in one save, retain a failed draft, and return focus to Update or the collection controls on close. The API SHALL reject a new source already tracked by another active or archived board.

#### Scenario: Change the source and name together

- **WHEN** an active board is saved with a valid name and a different canonical source
- **THEN** its existing board page shows the saved name and source
- **AND** the previous source remains in Archived with its original attribution, postings, read state and refresh history
- **AND** a fresh indexing task is queued for the updated board and unfinished old work cannot update it

#### Scenario: Reject or fail a source change

- **WHEN** the destination is already tracked or the operation cannot complete
- **THEN** the existing board and index remain intact
- **AND** the dialog retains the draft and reports the error

#### Scenario: Update the name without changing source

- **WHEN** the user saves a different name with the same canonical source
- **THEN** the new name appears on the same board and its postings
- **AND** its creation history, index and refresh work are preserved

#### Scenario: Cancel an update

- **WHEN** the user dismisses the dialog before saving
- **THEN** the saved name and URL remain as they were
- **AND** no write is requested

## MODIFIED Requirements

### Requirement: Read the local tracking list
The system SHALL provide board management at `/boards` with working navigation from the workspace. It SHALL label the navigation item Boards, visually and accessibly identify the current page, and omit a duplicate visible page title while retaining an accessible page heading. It SHALL show active boards by default and provide a separate archived view. View tabs and New board SHALL share a toolbar row. Each record SHALL show its company name, provider as a text badge, canonical source link, and applicable management actions with icons and visible labels. Active boards SHALL additionally expose a real Refresh action and concise per-board refresh feedback. The selected tab SHALL communicate archive state without a redundant status badge. The add form SHALL open in a modal from the toolbar or the active empty-state action. Local reads SHALL NOT fetch employer data, start indexing, or change board state; the independent app-visit refresh request SHALL NOT delay those reads. Empty, loading, and failure states SHALL be distinguishable.

#### Scenario: Active and archived views

- **WHEN** the user opens board management with both active and archived records
- **THEN** active records are shown initially and archived records can be viewed explicitly
- **AND** toggling views does not modify any board

#### Scenario: Identify the current page through navigation

- **WHEN** the user visits `/boards`
- **THEN** the Boards navigation link is visibly selected and marked as the current page for assistive technology
- **AND** the list toolbar appears without a duplicate visible page heading
- **AND** navigating to the workspace moves the selected state to Workspace

#### Scenario: Create a board in a modal

- **WHEN** the user opens New board
- **THEN** the registration form opens in an accessible modal and focuses the board URL
- **AND** successful registration closes the modal and displays the confirmed active board
- **AND** validation or save failures keep the modal and entered values available for correction

#### Scenario: Locate an existing source

- **WHEN** the user chooses to view a duplicate board from the creation modal
- **THEN** the modal closes, the appropriate list opens, and the existing card receives focus
- **AND** no duplicate is created or implicitly restored

#### Scenario: Card actions match archive state

- **WHEN** the user browses saved cards
- **THEN** each card displays its provider badge and its archive state is conveyed by the selected tab
- **AND** active cards offer Refresh, Update, and Archive with icons and visible labels
- **AND** archived cards offer Restore with an icon and visible label, without Update or Refresh

#### Scenario: Board card navigation preserves its controls

- **WHEN** the user activates a saved card outside its source link or controls
- **THEN** a stretched native link opens its future `/boards/[id]` company route with prefetch disabled
- **AND** the source link and Refresh/Update/Archive/Restore controls remain independently clickable and keyboard accessible
- **AND** Update opens the shared board form in a modal

#### Scenario: Empty list

- **WHEN** the selected view has no records
- **THEN** the user sees a truthful empty state and an appropriate add-board or return-to-active action
- **AND** Add your first board in the active view opens the same creation modal
- **AND** the empty state has the same minimum height as an ordinary board card
- **AND** no fabricated jobs, unread counts, refresh controls, or verification badges are displayed

#### Scenario: Local read fails

- **WHEN** local board data cannot be loaded
- **THEN** the user sees a failure with a retry action rather than a successful empty list
- **AND** no employer request is used as a fallback

#### Scenario: Refresh feedback preserves confirmed board data

- **WHEN** an active board is queued, refreshing, successfully refreshed, or failed
- **THEN** its card shows that outcome and its last successful refresh when one exists
- **AND** its saved name/source and retained jobs are not replaced by a loading screen or fabricated result

## REMOVED Requirements

### Requirement: Rename company labels without changing source identity

**Reason**: Update replaces title editing and supports corrections to the board URL.

**Migration**: Use Update to save the company name, board URL, or both. Saving the same canonical URL preserves the existing index.
