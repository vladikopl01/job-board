## MODIFIED Requirements

### Requirement: Persistent inset workspace navigation
The workspace SHALL expose Dashboard, Inbox, Jobs, Boards and Profile in a persistent desktop sidebar and accessible narrow-screen navigation. The root destination SHALL open Dashboard. Inbox SHALL carry the active unread count, independently of local list filters. The badge SHALL be absent until a count is known. A previously confirmed count SHALL remain available during retry. Its gray background SHALL remain distinct from navigation hover and selected surfaces, and selected navigation SHALL use a gray fill without adding a border. The brand SHALL be text-only. Top-level destinations SHALL show one page heading in the workspace header, with no duplicate section title in the scrolling content. Detail destinations SHALL use one shell breadcrumb trail with a linked parent collection and current identity, without a second in-page trail. Every destination SHALL expose a visible page title and identifiable active navigation. Navigation SHALL preserve the existing shared refresh and read-state coordination.

#### Scenario: Enter and navigate the workspace

- **WHEN** the user opens the root route and moves between destinations
- **THEN** Dashboard opens by default and the active destination is identified
- **AND** navigation, content, and controls remain usable at 320 CSS pixels and with keyboard input
- **AND** route changes reset workspace scrolling without focus causing a document scroll
- **AND** collapsed navigation uses square icon targets aligned with the shell header, and the text brand remains distinct from navigation controls

#### Scenario: Toggle the desktop sidebar

- **WHEN** a candidate expands or collapses the desktop sidebar
- **THEN** the control sits to the right of the text brand when expanded and aligns with the icon column above Dashboard when collapsed
- **AND** the navigation and Settings icons keep their positions and spacing while the labels appear or disappear
- **AND** keyboard activation is immediate and reduced motion avoids horizontal travel
- **AND** the narrow-screen drawer remains accessible from the page header

#### Scenario: Open Profile without onboarding

- **WHEN** a candidate chooses Profile from expanded, collapsed or narrow-screen navigation
- **THEN** the workspace opens `/profile` with Profile as its active destination and section title
- **AND** the candidate can leave without creating a profile, connecting a source or starting AI
- **AND** Inbox, Jobs and Apply still work with an empty profile and no agent configured
