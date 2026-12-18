## MODIFIED Requirements

### Requirement: Sidebar appearance settings
The application SHALL provide a Settings button at the bottom of the sidebar in expanded, collapsed and narrow layouts. It SHALL open a modal dialog with General, Agent usage and Storage. General SHALL open first and offer Light, Dark and System theme choices, Date format and Refresh on open. The dialog SHALL provide accessible names, keyboard navigation and dismissal. It SHALL show section navigation on the left on desktop and above the panel on narrow screens.

#### Scenario: Choose a theme with the keyboard

- **WHEN** a user opens Settings from the collapsed sidebar and selects Dark with the keyboard
- **THEN** Dark becomes selected and the application uses its dark palette
- **AND** dismissing the dialog with Escape restores focus to Settings

#### Scenario: Switch sections within Settings

- **WHEN** a user moves through the section list using the arrow keys
- **THEN** the current panel stays visible until the user activates another section with Enter or Space
- **AND** Settings loads account usage and storage measurements only after the user opens the corresponding section
- **AND** switching sections preserves unsaved input, the current Storage category, search and selection until the dialog closes

#### Scenario: Change date format

- **WHEN** a candidate chooses a date format in General
- **THEN** the browser remembers the choice and dates update without rewriting stored values
- **AND** a statement with only a year or month keeps that precision

#### Scenario: Resize while editing Settings

- **WHEN** the workspace becomes narrow with Settings open in front of an interview
- **THEN** Settings stays on top until dismissed and the interview returns with its draft intact

#### Scenario: Open Settings from the narrow drawer

- **WHEN** a user selects Settings in the mobile drawer
- **THEN** the drawer closes and the Settings dialog stays open with horizontal section navigation
- **AND** closing Settings returns focus to the workspace navigation button
