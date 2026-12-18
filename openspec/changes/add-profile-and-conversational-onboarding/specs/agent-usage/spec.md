## Purpose

Let candidates see their account allowance and limit autonomous research so they can save capacity for applications.

## ADDED Requirements

### Requirement: Shared account usage

Settings and every available agent surface SHALL offer the same keyboard-accessible **Usage** popover. Its trigger SHALL show the lowest remaining percentage among applicable limits when known. The popover SHALL identify the provider, shared account scope and each reported window with a remaining percentage, bar and known reset time. Checking usage SHALL NOT start a model request.

#### Scenario: Wait for limits and refresh them

- **WHEN** the first check is pending
- **THEN** the trigger reserves space for the allowance and the popover shows placeholders for the limits
- **WHEN** the allowance arrives
- **THEN** the placeholder transitions to the value with the standard button padding and reduced motion skips the size animation
- **WHEN** the candidate refreshes a known allowance
- **THEN** the existing numbers stay readable and **Refresh** stays disabled until the check finishes
- **AND** the icon spins unless reduced motion is enabled

#### Scenario: Select a model with a separate limit

- **WHEN** a candidate chooses a model with its own reported allowance
- **THEN** the interview gauge and reserve checks use the limit for that model
- **AND** the app uses the shared Codex limit when a separate limit is unavailable

#### Scenario: Check usage before an interview

- **WHEN** the provider reports 28% remaining in one window and 64% in another
- **THEN** the trigger shows 28% left and the popover distinguishes both windows and their respective resets
- **AND** opening it from Settings and Profile refers to the same account
- **AND** keyboard dismissal returns focus to the trigger

#### Scenario: Information is incomplete

- **WHEN** the provider omits a reset time or cannot report account limits
- **THEN** unknown times are omitted and missing limits show **Usage unavailable**
- **AND** the app never invents percentages, predicts a number of interviews left or substitutes conversation size or another account's data

### Requirement: Optional research reserve

**Settings → Agent usage** SHALL offer **Reserve usage for applications**, disabled by default. One saved percentage SHALL govern all applicable usage windows. When enabled, autonomous profile research SHALL pause before the next step if any remaining percentage is at or below the threshold or usage cannot be checked. The setting SHALL leave direct interview messages and user-requested application generation available subject to the provider's own limits.

#### Scenario: Inspect the reserve before enabling it

- **WHEN** the candidate focuses or activates the info button beside the reserve label
- **THEN** the explanation covers both reaching a limit and unavailable usage without toggling or saving the setting

#### Scenario: Hit the threshold in one window

- **WHEN** the candidate saves a 20% reserve and one window reaches 20% while another has 70% left
- **THEN** the app pauses further background research and identifies the limiting window
- **AND** the candidate can send an explicit message without restarting research
- **AND** Settings retains the choice across visits and explains that a request already running can cross the threshold

#### Scenario: Account usage cannot be checked

- **WHEN** usage becomes unavailable during authorized research
- **THEN** an enabled reserve pauses further work until the allowance can be checked
- **AND** with the reserve off, missing usage information alone does not stop research
- **AND** both cases expose the unavailable state and preserve progress

#### Scenario: Failed preference change

- **WHEN** an invalid percentage or storage failure prevents saving a reserve
- **THEN** the app reports the failure and continues using the last saved setting

### Requirement: Explicit recovery after exhaustion

When the provider reports exhaustion, the app SHALL preserve discoveries, interview progress and the current topic, show the reason and any known reset time, and offer **Resume research**. The app SHALL NOT automatically switch paid models, resume spending at reset or treat a countdown as proof of availability.

#### Scenario: Return after a reset

- **WHEN** the candidate returns after a reported reset time
- **THEN** the interview is readable and no paid work has restarted
- **AND** choosing Resume research checks availability and the current reserve before continuing from the saved topic
- **AND** a continuing restriction leaves the work paused without losing completed findings
