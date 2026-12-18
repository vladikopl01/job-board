## Purpose

Help candidates understand local workspace storage and reclaim temporary data while protecting their work and retained history.

## ADDED Requirements

### Requirement: Local storage overview

**Settings → Storage** SHALL show the total size of app-managed data, a segmented usage bar and matching rows with category names, sizes and available actions. The breakdown SHALL distinguish the job index, profile, saved interviews, original uploads and recoverable cache when present. Estimated sizes SHALL be labeled. Opening Storage SHALL NOT invoke an agent, fetch sources or remove information.

#### Scenario: Wait for the first measurement

- **WHEN** Storage opens without a previous measurement
- **THEN** the total, bar and category rows reserve their positions with placeholders until the measurement finishes
- **AND** the app offers no removal actions or invented totals while waiting

#### Scenario: Inspect usage

- **WHEN** a candidate has indexed jobs, interview conversations, profile statements and an uploaded CV
- **THEN** each category appears separately with readable sizes and each item contributes only once
- **AND** the candidate can distinguish stored data from space eligible for cache cleanup without relying on color

#### Scenario: An estimate fails

- **WHEN** an item cannot be measured
- **THEN** the app indicates incomplete information and a way to retry without claiming an unknown size is zero or offering to clear it as cache

### Requirement: In-place category exploration

Opening a category via its single-line row and trailing chevron SHALL keep the header, usage bar and list in place. The selected segment SHALL expand across that bar, showing the selected size alongside the overall total. Shades of the original accent SHALL correspond to named rows with size and share. A minimum visible width for nonempty segments SHALL preserve small values without changing the displayed measurements. The list SHALL fade into its footer only while more rows remain below. **All storage** and the Storage breadcrumb SHALL return to the overview.

#### Scenario: Reach the last item

- **WHEN** the candidate scrolls a breakdown or reviews a selection
- **THEN** the scrollbar clears the rows and the last item is reachable without scrolling the workspace behind Settings
- **AND** a shorter list stays still when it already fits

#### Scenario: Preview a share

- **WHEN** a candidate hovers over a segment or row, or focuses a row control with the keyboard
- **THEN** the matching row and segment are emphasized by highlighting the row and dimming the remaining segments
- **AND** the header previews the size and percentage within the displayed scope without changing the selection
- **AND** leaving the preview restores the keyboard-focused item or the scope total

#### Scenario: Pass over the bar or change scope

- **WHEN** the pointer crosses the bar briefly
- **THEN** no row scrolls into view until the first tooltip opens and moving between active segments switches previews immediately
- **WHEN** the candidate enters or leaves a breakdown
- **THEN** the list preserves the same gutter and its motion indicates direction unless the candidate prefers reduced motion

#### Scenario: Inspect a small category

- **WHEN** the candidate manages a category containing three items
- **THEN** the bar shows the three shares of that category and the list identifies each item
- **AND** returning restores the full breakdown without changing any data

#### Scenario: Find an item among hundreds

- **WHEN** a category contains too many items for individually readable segments
- **THEN** the largest items remain visible with the rest combined under **Other**
- **AND** the candidate can explore Other and search the complete category without double-counting grouped items

### Requirement: Selective removal and retention

The app SHALL keep original data management separate from **Clear cache**. It SHALL show what can be rebuilt and the amount to remove before confirmation. It SHALL retain interviews until explicit deletion and SHALL NOT automatically prune history based on age or size. Removing a conversation or source SHALL preserve established profile facts.

#### Scenario: Delete interviews deliberately

- **WHEN** the candidate reviews and confirms deletion of selected interviews
- **THEN** only those conversations and their associated app-managed interview data disappear
- **AND** saved profile statements, unrelated conversations, original files and indexed history remain available
- **AND** opening a category or dismissing the confirmation alone removes nothing

#### Scenario: Reclaim cache safely

- **WHEN** the candidate confirms clearing recoverable temporary data
- **THEN** only rebuildable items are removed and the app refreshes the breakdown
- **AND** original files, profile information, interviews, retained postings, read state, refresh history and any saved application material survive
- **AND** postings counted as cached during a board refresh remain part of the index

#### Scenario: Cleanup is interrupted

- **WHEN** removal fails for some items
- **THEN** Storage reports the failure, displays the remaining data after rechecking and allows retry without deleting unrelated items
