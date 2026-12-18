## Purpose

Give a candidate one locally maintained account of their experience and control over which facts can inform future applications.

## ADDED Requirements

### Requirement: Optional, comprehensive profile

Profile SHALL open on editable sections and statements. The candidate SHALL be able to create and maintain the entire profile locally without an account, AI or an interview. It SHALL accommodate personal details, employers, actual titles and dates, projects, contributions, outcomes, skills, education, qualifications, preferences and other experience across fields.

#### Scenario: Build a profile manually

- **WHEN** a candidate adds research, restaurant management and engineering experience, saves and reopens the workspace offline
- **THEN** all three remain available in one profile with the original titles and dates
- **AND** no interview, connection or role selection is required

#### Scenario: Browse overlapping work

- **WHEN** the candidate records successive roles at one employer and an independent contribution during the same period
- **THEN** the roles appear together on the employer timeline and the independent work can appear in its own project or GitHub group
- **AND** the candidate can describe a project spanning roles without maintaining duplicate statements

### Requirement: Nested experience and precise dates

Each entry SHALL have one editable statement, optional dates and any number of child statements. The menu beside a statement SHALL put text and date edits first, keep adding a child and adding context together and put deletion last. The date row SHALL use a separate calendar that preserves year, month and day precision and supports an ongoing end date.

#### Scenario: Upgrade a titled entry

- **WHEN** an existing entry has both a title and a distinct description
- **THEN** the title retains the original ID, dates and children and the description becomes an independently editable child
- **AND** pending edits to the description still target its text
- **AND** an empty or identical description creates no duplicate

#### Scenario: Track multiple achievements

- **WHEN** a candidate saves a position, selects a start month and **Present**, adds two achievements and reopens Profile
- **THEN** both achievements remain under the position with their own editing actions
- **AND** changing the display format preserves the month without assigning a day

#### Scenario: Move a branch or remove one entry

- **WHEN** a candidate moves a position under a different entry
- **THEN** the position and its descendants move together and no entry can be moved inside itself or one of its descendants
- **AND** deleting just the position promotes the immediate children to its previous level

### Requirement: Flexible sections and direct actions

The candidate SHALL be able to create, rename, reorder and remove default and custom sections and add, edit, move and delete individual statements. These actions SHALL remain distinct from agent tools. Removing a section SHALL show affected contents and offer moving them elsewhere or deleting them, preserving independently held information.

#### Scenario: Remove a populated section

- **WHEN** the candidate removes Projects and chooses to move its contents
- **THEN** the chosen destination contains the moved work once and independent employer records remain intact
- **AND** abandoning the operation before confirmation leaves both sections unchanged

#### Scenario: Recover from a failed change

- **WHEN** a save, move or section removal fails
- **THEN** the last committed profile remains available without partial moves or deletions
- **AND** the candidate sees how to retry and can recover any unsaved input

### Requirement: Inline editing and individual Undo

**Edit** SHALL let the candidate change text in place. **Save** SHALL commit the change. Clicking outside the editor or pressing Escape SHALL dismiss the draft without committing it. There SHALL be no separate Cancel button. A successful manual change SHALL briefly fade the edited statement and expose a nearby ghost **Undo** action without a toast. The feedback SHALL remain accessible with a keyboard and reduced motion.

#### Scenario: Switch between editing and reading

- **WHEN** a candidate types a change, moves focus to Save and activates it
- **THEN** the new text is saved once and announced to assistive technology
- **AND** clicking away from a subsequent draft retains the saved text and its Undo without sending the draft to the interviewer

#### Scenario: Undo one of several edits

- **WHEN** the candidate saves two different statements and chooses Undo beside the first
- **THEN** only the first returns to its immediately previous value in one action
- **AND** the second retains its own Undo without a countdown for the current Profile visit

#### Scenario: A previous value becomes stale

- **WHEN** the same statement is saved again, changed by the agent or removed
- **THEN** an older Undo cannot overwrite the change or restore a deleted statement
- **AND** only a new manual save creates a replacement Undo
- **AND** leaving Profile ends the visit without keeping a permanent edit history

### Requirement: Maintained facts govern future use

The maintained profile SHALL be the sole source of candidate facts for future applications. It SHALL support selecting relevant experience without losing unrelated history. The system SHALL exclude unaccepted interpretations, deleted details, raw interviews and unreviewed research from that selection. Preferences SHALL inform meaning without treating private wording as employer-facing copy.

#### Scenario: Select experience for a particular role

- **WHEN** relevant context is requested for a systems role from a profile containing Rust and unrelated hospitality work
- **THEN** the selection can include Rust contributions with their actual project domain, title, personal responsibility and team credit
- **AND** omitted work remains available to other selections

#### Scenario: Correct or remove a claim

- **WHEN** the candidate corrects ownership or removes an achievement still present in an old interview
- **THEN** future context reflects the correction or omission even if a source still contains the original claim
- **AND** existing application material stays unchanged
- **AND** the candidate can explicitly add the information back later
