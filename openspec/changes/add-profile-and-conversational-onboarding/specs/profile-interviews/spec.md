## Purpose

Help candidates uncover the value of their work through focused interviews that follow their corrections and remain available locally.

## ADDED Requirements

### Requirement: Explicit entry into an interview

Profile SHALL offer an optional first interview with or without sources. **Add context** SHALL open beside the selected statement, group or section and **Interview** SHALL support a broader review. The candidate SHALL be able to add instructions before sending a message or explicitly starting an interview or research. Opening, typing, dismissing, browsing and direct editing SHALL NOT initiate model calls.

#### Scenario: Enter Profile

- **WHEN** a candidate opens Profile on a wide screen
- **THEN** the interview is already open beside the editor without taking focus
- **AND** Add section stays above the editor, aligned with the panel heading and the switch between Interview and History
- **WHEN** the screen is too narrow for both panes
- **THEN** the candidate can open Interview over Profile and close it to return to editing

#### Scenario: Adjust the workspace

- **GIVEN** the desktop editor and interview start at equal widths
- **WHEN** a candidate drags the divider or adjusts it with the keyboard
- **THEN** the profile and interview share the available width with independent scrolling
- **AND** each pane retains at least a third of the width, with midpoint snapping for pointer drags
- **AND** switching between History and Interview keeps the chosen split for this visit

#### Scenario: Choose a model and reasoning effort

- **WHEN** the candidate opens the model picker or reasoning control in the composer
- **THEN** the app lists visible models from the local Codex CLI
- **AND** the reasoning slider snaps to supported levels, announces the current level and allows a reset to the model default
- **AND** switching models restores that model’s default effort
- **AND** the current choices apply to each newly submitted message, research run, retry or resumption during this visit
- **AND** an unavailable list allows a retry and continued use of the configured defaults

#### Scenario: Customize model visibility

- **WHEN** the candidate unchecks a model in Settings → Models
- **THEN** that model disappears from the picker in this browser until checked again
- **AND** hiding the active model resets the next selection to the configured default without changing an active request
- **AND** the default option is always available

#### Scenario: Switch between History and Interview

- **WHEN** the candidate opens History
- **THEN** each topic shows its status and date together under a single-line title, with the full title available on hover or focus if clipped
- **WHEN** the candidate switches from History to a fresh interview
- **THEN** Sources stays collapsed and the conversation offers a first prompt with the usage disclosure visible before submission
- **AND** the candidate can type or open Sources without starting a request

#### Scenario: Attach a contribution to an existing position

- **WHEN** a candidate describes an achievement in a focused interview about a saved position
- **THEN** the interviewer can attach the contribution beneath that position using its current identity and revision
- **AND** a missing or changed parent prevents a stale attachment

#### Scenario: Manage sources during an interview

- **WHEN** the candidate expands **Sources** and opens **Add source**
- **THEN** the composer expands upward, the source list appears below its toggle and the message box stays in place
- **AND** the type selector and source field share a row in a one-to-two ratio
- **AND** the candidate can scroll the form and source list independently of the conversation, including after an invalid entry
- **AND** links show the domain and path without a scheme or leading www, truncate on one line and leave room for Disconnect
- **AND** Usage remains inside the message input and the action row stays above it
- **AND** with sources selected and no active run, **Research sources** appears alongside the Sources toggle and requires explicit activation
- **WHEN** the candidate closes **Sources**
- **THEN** the conversation fills the space above the remaining controls

#### Scenario: Decide against using the agent

- **WHEN** a candidate opens Add context on a project, drafts a message and switches to History
- **THEN** the selected project is visible during composition and no model run, research or profile change occurs

#### Scenario: Start from scratch or revisit one topic

- **WHEN** a candidate starts without sources or sends a focused request about a selected role
- **THEN** the interviewer begins with that available context and the candidate's instructions
- **AND** the candidate can return to the same section on a narrow screen or with a keyboard

#### Scenario: Local agent unavailable

- **WHEN** a requested interview cannot start because the local agent, model or sign-in is unavailable
- **THEN** the candidate sees the reason and a recovery action
- **AND** manual editing, prior conversations and the job index remain available without switching providers or models

### Requirement: Evidence-led conversation

The interviewer SHALL ask one focused question at a time, adapting to prior answers and concrete findings. It SHALL explore the problem, constraints, personal contribution, collaboration and impact where useful. It SHALL accept qualitative results and preserve uncertainty without inventing titles, ownership, skills, outcomes or metrics. The candidate SHALL be able to skip, steer, stop and return.

#### Scenario: Discover the value of overlooked work

- **WHEN** the candidate describes five years at a company and research identifies an internal design tool
- **THEN** the interviewer asks about a specific decision or contribution to that tool
- **AND** after learning what the candidate built, it can ask who benefited without demanding numerical evidence or presenting a questionnaire

#### Scenario: Candidate controls completion

- **WHEN** the interviewer considers the context sufficient for a useful application
- **THEN** it summarizes progress and offers **Finish interview** and **Keep exploring** without a completion score
- **AND** choosing to continue permits another topic in the same interview, which ends only on candidate confirmation

### Requirement: Progressive changes and live corrections

The system SHALL record explicit statements progressively and summarize inspectable changes without requiring approval for every sentence. Inferences SHALL remain separate until established. The interviewer SHALL be able to organize new material and propose significant changes to a candidate's existing organization before applying them.

#### Scenario: Distinguish an explicit contribution from an inference

- **WHEN** a candidate says they implemented cache invalidation and a teammate updated the browser
- **THEN** the profile reflects the candidate's part and retains team credit
- **AND** an inferred leadership role stays out of the facts and the candidate can keep talking

#### Scenario: Reorganize as new context emerges

- **WHEN** new findings connect several items in sections the candidate organized
- **THEN** the interviewer can create a group for the new work and suggest regrouping the existing entries
- **AND** the existing layout stays intact until the candidate accepts the restructuring

#### Scenario: Correct the interviewer during a turn

- **WHEN** the interviewer asks about implementing offline search and the candidate saves that they designed the experience while a teammate built the index
- **THEN** the active interviewer receives the correction and continues with a relevant design question without requiring the candidate to repeat it
- **AND** a conflicting late result cannot undo the correction or continue questioning the old premise
- **AND** unrelated findings remain usable

#### Scenario: Move, undo or remove the current topic

- **WHEN** a candidate moves, undoes or deletes the statement under discussion
- **THEN** the same interview follows the new location or restored value, or moves past the removed material
- **AND** unsaved input never enters the interview and a profile change alone never launches another session or resumes paused research

### Requirement: Local conversation history

The candidate SHALL be able to reopen completed interviews by topic, continue unfinished ones or start fresh. The interviewer SHALL use the relevant maintained profile and current conversation, respecting later corrections. The app SHALL retain interviews until explicit deletion and SHALL NOT replay messages or start a model on open.

#### Scenario: Inspect a completed run

- **WHEN** a run with intermediate activity finishes
- **THEN** the final reply remains visible beneath a collapsed disclosure showing elapsed time, or a step count for untimed history
- **AND** expanding the disclosure shows that request’s recorded steps, access messages and links to saved changes without another model call
- **AND** changing the disclosure leaves other replies and their activity independent
- **AND** the app never stores private reasoning for this view

#### Scenario: Revisit an old interview

- **WHEN** the candidate returns after a restart
- **THEN** sent messages, replies and the current topic are available for the selected interview
- **AND** starting fresh uses current facts without importing another conversation's obsolete wording

#### Scenario: Resume after correcting an earlier claim

- **WHEN** an earlier reply says the candidate led a migration and they later correct Profile to say they migrated the payments service
- **THEN** the original exchange remains readable and resuming the interview uses the corrected scope of work
- **AND** the interviewer cannot restore the leadership claim from that exchange or assume it in the next question

#### Scenario: Read a long conversation

- **WHEN** the candidate opens a lengthy interview, scrolls back and receives a streaming reply
- **THEN** recent messages appear first, earlier pages load on demand without losing reading position and the active reply updates in place
- **AND** paging back and forth preserves message order without gaps or duplicates and leaving the conversation releases its loaded history

#### Scenario: Navigate by request

- **WHEN** the candidate hovers or focuses a request marker in a conversation with multiple requests
- **THEN** the marker previews that request and its answer when available
- **AND** activating the marker jumps to the request even outside the loaded pages, without replaying the work

### Requirement: Recoverable agent work

The app SHALL preserve committed work and prevent duplicate or stale writes across retries, simultaneous tabs, interruption and cancellation. An interrupted or invalid reply SHALL NOT be treated as a completed answer or silently retried at the candidate's expense.

#### Scenario: An interview is interrupted

- **WHEN** a timeout, invalid result or server restart interrupts an accepted request
- **THEN** the candidate can see the saved message, the incomplete state and a way to retry
- **AND** existing facts, history and indexed jobs stay intact
- **AND** reopening the interview makes no further chargeable request

#### Scenario: Two tabs submit the same action

- **WHEN** the same pending turn is submitted again while already accepted
- **THEN** there is only one execution, message and set of confirmed changes for that action
