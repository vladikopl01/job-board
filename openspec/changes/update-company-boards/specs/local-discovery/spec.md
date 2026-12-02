## MODIFIED Requirements

### Requirement: Consistent collection controls and layouts
Inbox, Jobs and Boards SHALL default to Table when the URL layout is missing or invalid, while preserving explicit List and Cards URLs. Jobs and Boards SHALL provide List, Cards and Table layouts selected through an installed shadcn radio menu whose trigger shows the current view icon and List, Cards or Table label, without a redundant Layout menu heading first in the right action group. Search, filters and sorts SHALL occupy the left group of one responsive toolbar; actions and display controls SHALL occupy the right. Toolbar controls SHALL use matching installed component sizes and the same semantic border color for search and outlined buttons. Boards actions SHALL be labeled New and Refresh. Popovers and dropdowns SHALL align to the side of their trigger: start for the left group and end for the right group. The application SHALL use the CLI-generated shadcn preset b1D0dv72 for component styles, theme tokens and Inter typography. They SHALL share the same filtered collection and URL state. Search SHALL compose the installed shadcn input, debounce after 300ms, preserve IME composition, and retain a leading icon and a clear action. The tablecn advanced filter and sort menus SHALL support up to 12 text/select conditions and five ordered sort fields, AND/OR joining, disabled conditions, removal, reset and reordering through one drag handle per rule with keyboard support. Add filter and Add sort SHALL open a searchable field list and create no rule until the user chooses a field. Separate move-up/down buttons SHALL NOT be shown. Availability and board Status SHALL be regular select filter conditions, initially Open and Active respectively, with no separate toggles. Empty filter and sort popovers SHALL stay compact and expand only when condition rows require room. Refresh SHALL retain its label and rotate the existing refresh icon while busy, respecting reduced motion; no separate activity row SHALL be shown. Read status SHALL be unavailable in Inbox and combinable with Availability throughout Jobs. Jobs SHALL filter and sort the full local collection before count and pagination; Boards SHALL do the same over its confirmed local result set. Table layout SHALL use tablecn DataTable with column visibility, ordering, pinning and resizing retained in browser storage. Column visibility SHALL use labeled installed shadcn checkboxes; required columns SHALL be disabled and keyboard Space SHALL toggle optional columns. A compact divided workspace footer below the content scroller SHALL retain result range, page position, previous/next and 10/25/50 per-page choice. Selection actions SHALL occupy a separate row above pagination in the same footer without covering results or raising pagination into the content. Layout changes SHALL NOT change read state or membership. Cards SHALL use one-line truncated headings, compact location summaries, equal grid heights and bottom-aligned actions; full values SHALL remain reachable in details. Inbox SHALL omit redundant per-row unread badges and show the count in its heading and navigation. Board detail headers SHALL place the provider badge beside the heading and group Refresh, Update and Archive on the left. The reader SHALL use a compact width with Previous/Next on the left and icon-only Expand/Close controls on the right.

#### Scenario: Change presentation and page size

- **WHEN** the user switches a filtered collection between List, Cards, and Table
- **THEN** its filters, page, and selected IDs stay consistent
- **AND** changing page size resets to the first page and reconciles page-scoped selection

#### Scenario: Type and clear a query

- **WHEN** the user types a query, navigates to a URL with another query, or clears the query
- **THEN** only the settled current query drives the collection and obsolete pending input cannot overwrite the navigated query
- **AND** typing through an input method does not search unfinished composition


#### Scenario: Refine and customize a collection

- **WHEN** the user adds, pauses, reorders or resets conditions and ordered sorts
- **THEN** the collection and URL represent those choices before pagination
- **AND** clearing conditions and sorting together clears both and restores AND joining
- **AND** column width, order, pinning and visibility survive remounting without changing membership

#### Scenario: Choose a field before adding a rule

- **WHEN** the user opens Add filter or Add sort
- **THEN** a searchable list of eligible fields appears without changing the query
- **AND** choosing a field creates its rule and closes the field picker
