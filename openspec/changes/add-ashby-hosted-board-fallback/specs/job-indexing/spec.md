## MODIFIED Requirements

### Requirement: Complete supported public feeds

The system SHALL index discoverable postings from tracked Ashby, Lever global, and Lever EU boards without employer credentials or an AI dependency. It SHALL accept a board result only after validating the complete feed, all required pages, consumed posting fields, and unique external references. It SHALL exclude explicitly unlisted Ashby postings and SHALL NOT exclude postings by role, department, or user discovery preferences. A malformed or ambiguous included posting SHALL fail the board result rather than being silently skipped.

#### Scenario: Supported providers and regions

- **WHEN** a valid complete feed is retrieved for an Ashby, Lever global, or Lever EU board
- **THEN** its discoverable postings can be indexed through the same internal posting contract
- **AND** Lever regional identity is retained without substituting the other regional feed
- **AND** no employer credential or AI call is required

#### Scenario: Public listing visibility

- **WHEN** an Ashby response contains both listed postings and postings explicitly marked unlisted
- **THEN** only discoverable postings enter the board's snapshot
- **AND** role and department values do not otherwise exclude jobs from indexing

#### Scenario: Ashby API returns HTTP 404

- **WHEN** the public Ashby posting API returns HTTP 404
- **THEN** the system SHALL use the public hosted board and its posting pages within the same refresh limits
- **AND** a complete hosted result SHALL retain the Ashby posting IDs used by the public API
- **AND** a missing, invalid, or inconsistent board or posting page SHALL fail the refresh and preserve the prior index

#### Scenario: Lever traversal exhaustion

- **WHEN** a Lever page contains fewer postings than requested but is not empty
- **THEN** collection continues at the next offset based on the count actually received
- **AND** completion requires an empty page within the allowed request and size budgets

#### Scenario: Unstable paginated removals

- **WHEN** a Lever traversal would mark any current posting unavailable
- **THEN** a second complete traversal must confirm the same discoverable reference set before that result is accepted
- **AND** a differing set, overlapping duplicate, or failed confirmation leaves the entire prior index unchanged

#### Scenario: Invalid or incomplete provider result

- **WHEN** the selected provider path yields an unsuccessful, truncated, malformed, unsupported, or ambiguous result, or cannot finish within its bounds
- **THEN** the board refresh fails with a safe actionable reason
- **AND** no partial feed or fabricated empty feed is reconciled
