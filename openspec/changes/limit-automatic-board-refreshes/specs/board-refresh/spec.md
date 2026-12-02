## ADDED Requirements

### Requirement: Workspace automatic refresh interval

Settings SHALL provide a grouped number input and Hours or Days selector for the minimum time between a board's last attempt and an automatic refresh. The default SHALL be one day, equivalent to 24 elapsed hours. The system SHALL accept positive whole numbers and retain the saved value and unit across browser tabs and server restarts. Saving SHALL update eligibility for the next app open. The system SHALL keep the previous interval on validation or storage failure and report a recoverable error.

#### Scenario: Save an interval in hours

- **WHEN** the user saves six hours in Settings
- **THEN** Settings shows six hours when reopened and the next app open uses that interval for every active board
- **AND** saving itself queues zero refreshes

#### Scenario: Invalid interval

- **WHEN** a request supplies a missing, zero, negative, or fractional number or an unsupported unit
- **THEN** the system rejects the request and retains the last valid preference

## MODIFIED Requirements

### Requirement: Explicit refresh triggers independent of local reads

The system SHALL queue first indexing when a new board is registered or its canonical source is replaced. On the initial browser visit to the running app, including a reload or reopening, it SHALL request refreshes only for active boards whose last attempt started at least the configured interval ago or that have never started an attempt. A started attempt SHALL count regardless of its trigger or outcome. The app visit SHALL resume previously queued work even when no new boards are due. Manual Refresh SHALL be available during the automatic interval, subject to in-flight coalescing and provider cooldowns. Local results SHALL be read and displayed without waiting for refresh completion. Navigation, prefetching, focus/reconnect events, status polling, local GET requests, and restoration SHALL NOT independently start provider refreshes. There SHALL be no periodic provider polling in this change.

#### Scenario: First indexing after registration

- **WHEN** a new board is registered
- **THEN** its first refresh is durably queued in the same transaction as the board
- **AND** the local save returns before provider work runs through the existing post-response coordinator
- **AND** indexing progress and failures use the existing per-board feedback without requiring another click

#### Scenario: Initial visit with indexed jobs

- **WHEN** the user opens or reloads the app with active tracked boards and stored jobs
- **THEN** local results load independently of refresh work
- **AND** eligible active boards receive refresh requests with visible progress or an actionable scheduling failure
- **AND** active boards with a recent attempt are skipped, including those whose last attempt failed or was requested manually

#### Scenario: Automatic refresh becomes due

- **WHEN** the user opens the app exactly one configured interval after an active board's last attempt started
- **THEN** the board is eligible for a new automatic refresh, subject to in-flight coalescing and provider cooldowns

#### Scenario: Open with recent boards and queued work

- **WHEN** a restart leaves previously accepted work queued and every other board has refreshed recently
- **THEN** opening the app resumes the queued work and creates zero new attempts

#### Scenario: Navigation and query activity

- **WHEN** the user moves between app routes, focuses the window, reconnects, or triggers local query revalidation or prefetch
- **THEN** those events do not independently request another provider refresh

#### Scenario: Manual refresh and ineligible target

- **WHEN** the user requests Refresh for an active board
- **THEN** its refresh is accepted or coalesced with existing work, including within the automatic interval
- **AND** an unknown board returns not found and an archived board returns a conflict without starting work

#### Scenario: Refresh every active board

- **WHEN** the user selects the secondary Refresh all action beside New board
- **THEN** all active boards are accepted/coalesced or individually deferred for provider cooldowns
- **AND** archived boards are excluded and no duplicate requests are sent while scheduling is pending
- **AND** an accessible spinner with Refreshing boards… appears beside the view tabs while that batch is scheduling or its accepted tasks are pending

#### Scenario: Single-board progress after a completed batch

- **WHEN** a completed all-board refresh is followed by a manual refresh of one board
- **THEN** progress appears in that board's Refresh button without duplicate per-card progress text
- **AND** Refreshing boards… does not appear beside the tabs for that standalone task

#### Scenario: No active boards

- **WHEN** an app-visit request finds no active boards
- **THEN** it completes successfully without creating work or contacting any provider
