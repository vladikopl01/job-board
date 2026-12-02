## MODIFIED Requirements

### Requirement: Consistent badge motives and action states

The application SHALL retain shadcn preset b1D0dv72. Badges SHALL share one application component and preset geometry, with color-only variants for providers, read states, availability and counts. Table links to jobs and boards SHALL use ghost button styling and retain native link semantics. Company names SHALL use text links outside tables. Text links throughout the app SHALL underline on hover and visible keyboard focus. URL values in tables and inline links in imported job descriptions SHALL be visibly underlined. Read states, company hover and counters SHALL use the installed shadcn neutral palette in both themes. Filter/sort counters SHALL use a filled contrasting neutral badge variant, shared with unread totals. Selection controls SHALL match Button sizes and change to Done while active. Archive and remove actions SHALL use destructive variants.

#### Scenario: Entering selection mode

- **WHEN** a user activates Select
- **THEN** the same toggle changes to Done with an active treatment and matching button size
- **AND** finishing selection restores Select and its focus behavior

#### Scenario: Identifying a link

- **WHEN** a user hovers a text link or reaches it by keyboard
- **THEN** the link label is underlined

#### Scenario: Hovering a table entity link

- **WHEN** a user moves the pointer within a cell that links to a job or board
- **THEN** the ghost button fill stays visible across the cell's hover area
