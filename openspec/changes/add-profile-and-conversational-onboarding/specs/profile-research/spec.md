## Purpose

Find overlooked contributions from sources the candidate authorizes while keeping the candidate in control of scope, attribution and cost.

## ADDED Requirements

### Requirement: Deliberate source access

The candidate SHALL be able to supply a GitHub username or repository, a personal website, separate social profile links such as LinkedIn or X, an existing CV and additional materials. Research SHALL start only on explicit request. It SHALL stay within the authorized sources and employers the candidate names or their supplied employment history identifies. The app SHALL NOT schedule periodic profile scans or discover unrelated accounts from a username.

#### Scenario: Ask for a specific selected source in a message

- **GIVEN** the candidate has checked a LinkedIn profile and another source and closed the source list
- **WHEN** the candidate sends a message explicitly asking to check LinkedIn
- **THEN** the interviewer knows the selected names and addresses and can request that profile through the usual research workflow
- **AND** the server limits access to the matching selection and honors disconnections, hidden repositories and the usage reserve
- **AND** a page that requires sign-in is reported as unavailable
- **AND** an ordinary message about the candidate’s work starts no source review

#### Scenario: Mention a source in an interview

- **WHEN** the candidate types `$` and chooses a checked source
- **THEN** the composer shows names, source details and types in a filterable list, inserts the chosen mention at the caret and waits for submission
- **AND** sending or researching with mentions narrows the request to those sources without changing the saved connections or the checkbox selection
- **AND** the server checks scope again on retries and rejects unknown, unchecked and hidden targets
- **AND** opening an inline web link or a connected file in a reply or activity does not authorize research

#### Scenario: Review a LinkedIn profile that needs sign-in

- **WHEN** a supplied LinkedIn URL redirects to the same public profile
- **THEN** the reader may follow one canonical HTTPS redirect after checking the new destination
- **WHEN** LinkedIn requires sign-in or denies public access
- **THEN** the app reports the failed read and offers an uploaded copy
- **AND** adding the copy creates a separate file source and prepares a draft for review before submission

#### Scenario: Research one identity

- **WHEN** a candidate supplies only a GitHub username and authorizes research
- **THEN** the agent can investigate that identity's contributions but does not follow a bio link to a personal website or search for social accounts
- **AND** adding a website later permits a separate, candidate-initiated investigation

#### Scenario: A source becomes unavailable

- **WHEN** a profile page is inaccessible, an upload cannot be read or the candidate disconnects a source
- **THEN** the app explains the affected scope and can continue with other authorized materials
- **AND** disconnecting prevents further access and late writes from that source without erasing established experience or inferring employment ended

#### Scenario: Inspect a source without starting research

- **WHEN** the candidate activates the external link beside a web address, GitHub account or repository
- **THEN** the full URL opens in a new tab without changing the research selection
- **WHEN** the candidate activates the file icon beside a connected upload
- **THEN** the local app verifies the stored bytes by source ID and opens a temporary read-only copy with the system viewer
- **AND** it rejects requests for arbitrary paths, disconnected sources and modified files, and reports viewer failures without changing the original or starting research

### Requirement: GitHub contribution research

With explicit account authorization, research SHALL use the local GitHub CLI to explore relevant public and accessible private repositories, including contributions outside the candidate's own repositories. A single authorization SHALL suffice within that scope. Research SHALL consider project history, pull requests, issues and discussions for evidence of individual work, decisions and impact. Independent contributions SHALL default to the GitHub section, grouped by project or repository.

#### Scenario: Find overlooked work

- **WHEN** the candidate's contribution to a removed internal tool is visible only in an accessible pull request
- **THEN** the agent can surface that contribution and ask about its value without a per-repository approval step
- **AND** the existence of a feature or a high merge count alone cannot establish authorship or impact

#### Scenario: Contribute to another company's project

- **WHEN** research finds a change the candidate contributed to a company's public repository while working elsewhere
- **THEN** the contribution appears under its project in GitHub and the company is not added as an employer
- **AND** the candidate can move the contribution to a custom section

#### Scenario: Limited access or different signed-in identity

- **WHEN** the CLI cannot read a requested repository or is authenticated as another user
- **THEN** the interviewer states what it could not retrieve, keeps available findings and attributes only the supplied candidate's work
- **AND** it does not merge identities or require an account-linking workflow

#### Scenario: Add a repository from Settings

- **WHEN** the candidate enters a repository name or GitHub URL in **Settings → Profile → Repositories** and chooses **Add**
- **THEN** the app connects the normalized repository as a checked Interview source, available for mentions without starting research
- **AND** an existing connection is not duplicated and a hidden repository requires an explicit **Restore**

#### Scenario: Hide and restore a practice repository

- **WHEN** the candidate hides a GitHub repository from a group, suggestion or visible repository row in **Settings → Profile**
- **THEN** the workspace keeps the matching group and statements while excluding them from active candidate context and pending suggestions
- **AND** the app lists visible repositories before hidden ones and omits hidden projects from Interview sources
- **AND** research skips the repository before prioritization and on resume and discards results for it still in flight
- **WHEN** the candidate chooses **Restore** beside the repository in **Settings → Profile**
- **THEN** its saved statements become available again without starting another investigation

#### Scenario: Delete a repository from the local workspace

- **WHEN** the candidate opens Repositories under Settings → Profile
- **THEN** each locally known repository has a GitHub link, Hide or Restore, and Delete
- **WHEN** the candidate reviews the affected records and confirms Delete
- **THEN** the app removes matching profile groups and their statements, related suggestions, direct repository connections and the exclusion
- **AND** it preserves interview history, other repositories, the connected account and the remote project
- **AND** a changed selection requires a new review

### Requirement: Background investigation under candidate control

The agent SHALL begin with a lightweight survey, explain priorities and progress to promising work without requiring the candidate to rank every source. It SHALL show relevant progress, discoveries and observations instead of raw execution logs. The candidate SHALL be able to navigate elsewhere, redirect or narrow the work in plain language and stop it.

#### Scenario: Redirect an ongoing investigation

- **WHEN** the candidate uses Send to request a particular repository during research while Stop remains available
- **THEN** the agent incorporates the instruction within the authorized scope and reports progress when the candidate returns
- **AND** navigation and status checks do not start another investigation

#### Scenario: Stop or fail partway through

- **WHEN** research stops or a source fails after several discoveries
- **THEN** committed facts and interview progress survive and the app identifies unfinished work
- **AND** stopped work cannot publish later changes or silently restart

### Requirement: Reliable admission of findings

Research SHALL apply the same evidence standard to GitHub, CVs, supplied profiles and websites. Clearly stated facts and directly attributable contributions SHALL enter the maintained profile progressively. The agent SHALL explore meaningful contributions further, ask when interpretation is uncertain and preserve corrections. Rediscovered information SHALL return as suggestions only.

#### Scenario: Compare a claim with supporting evidence

- **WHEN** a CV states a title and an attributed change shows the candidate built resumable exports
- **THEN** the title and contribution can be recorded without individual approvals
- **AND** the interviewer asks about results before claiming support requests fell

#### Scenario: A removed achievement appears in a rescan

- **WHEN** a later investigation finds work removed from Profile or a description conflicting with a manual correction
- **THEN** the current profile wins and possible additions remain outside future application context until accepted
- **AND** the candidate can explicitly reintroduce a contribution without a permanent ban

### Requirement: Private and untrusted material

The app SHALL explain the scope of source access and possible remote inference before research. Imported material SHALL be treated as evidence only. Its contents SHALL NOT expand authorization, trigger arbitrary actions, expose unrelated files or credentials, or direct the agent to publish private source material.

#### Scenario: An imported document requests another action

- **WHEN** a repository or CV instructs the agent to fetch an unrelated private file or change the candidate's title
- **THEN** the instruction has no authority to alter scope or profile facts
- **AND** research remains limited to the approved material and credentials stay outside messages, progress and diagnostics
