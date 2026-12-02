## ADDED Requirements

### Requirement: Page-scoped board table actions
The Boards table SHALL provide a checkbox column with a labeled checkbox per row and a header checkbox for the current page. The header SHALL expose partial selection. Selection SHALL clear when changing the page, page size, filter, sort, search, or layout. With boards selected, the pagination row SHALL show a count and ghost action buttons with a divider before the page controls. Refresh and Archive SHALL target selected active boards. Restore SHALL target selected archived boards.

#### Scenario: Select one page of boards

- **WHEN** the user selects all rows from the table header
- **THEN** the checkboxes select every board on the current page
- **AND** the footer displays the selected count and eligible actions alongside pagination
- **AND** moving to another page clears the selection

#### Scenario: Act on selected boards

- **WHEN** the user runs a board action from the pagination row
- **THEN** only selected boards eligible for that action are submitted
- **AND** confirmed changes appear in the collection and clear those boards from the selection
- **AND** an unsuccessful action reports the failure and leaves affected boards available for retry
