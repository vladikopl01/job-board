# Search, filters and tables

[Workspace guide](README.md) · [Inbox and Jobs](jobs.md) · [Boards](boards.md)

To find remote engineering jobs in Europe, open **Jobs**, keep **Availability** set to **Open** and add three conditions under **Filter**. Choose **Region** → **Europe**, **Department** → **Engineering** and **Workplace** → **Remote**. Combine them with **and**. Bookmark the resulting URL to run the same search against the latest local index.

## Search and filter

| Collection     | Search looks at                      | Available filters                                                               |
| -------------- | ------------------------------------ | ------------------------------------------------------------------------------- |
| Inbox          | Job title and plain-text description | Job, Company, Board, Provider, Location, Workplace, Country, Region, Department |
| Jobs           | Job title and plain-text description | All Inbox fields plus Availability and Read status                              |
| A board's jobs | Title and description on that board  | Jobs fields except Board, which is fixed                                        |
| Boards         | Company name and source URL          | Company, Provider, Source URL, Status                                           |

Search uses up to 200 characters. It treats characters such as `%` and `_` literally and runs locally 300 ms after typing stops or text composition finishes. Back and Forward restore the URL's search and cancel pending text.

When a search has no matches, the query stays visible. Choose **Clear search** to remove just the search text. If other filters also narrow the results, **Clear filters** resets the search and conditions together. Table headers stay visible even when there are no rows. A failed request has its own retry action.

Use **Add filter** to search the field list and choose a field. Text conditions can match all or part of a value. Selection fields support individual and multiple choices, including exclusions. You can also test whether a field is empty. Search long option lists by name.

- Combine up to 12 conditions with **and** (all) or **or** (any). A multiple-choice condition accepts up to 20 values.
- Disable a condition to keep it for later. Disabled and incomplete conditions have no effect. Reorder rules with the drag handles or keyboard, remove individual rules or use **Reset filters** to clear the conditions, including any default Availability or Status rule.
- **Availability** in Jobs and **Status** in Boards participate in the same combination as the other rules. For instance, **Open or Remote** includes every open job and remote jobs from History. Use **Open and Remote** to require both.
- Search text, the fixed Inbox scope and a board page's company restriction still apply when you choose **or**. An archived board page starts on History.

To find open jobs in either Spain or Portugal, keep **and** between conditions. Set **Availability** to **Open**, then choose **Country → Is any of** and select both countries. This keeps closed jobs out of the results.

## Interpret location and department

**Location** searches the employer's wording. **Country** and **Region** use recognized labels across all reported locations. **Workplace** describes remote, hybrid or on-site work independently of geography. Always check the original posting for eligibility restrictions.

| Employer information               | How to find it                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------- |
| A recognized country such as Spain | Both Spain and Europe match. Country options display flags where available.                   |
| EU or Europe with no named country | Europe matches. Selecting Spain requires explicit evidence of Spain.                          |
| APAC, EMEA or Worldwide            | The corresponding broad label matches. It does not imply eligibility in any specific country. |
| City only or ambiguous text        | Use Location to search the text. Country stays Unknown without a recognized country.          |

Excluded countries do not count as positive matches. Recognized countries also contribute to broader regions such as the Americas and Latin America and Caribbean. See the [normalization data notice](../packages/job-boards/NOTICE.md) for the group definitions.

**Department** groups the supplied department, using the team only when the department is missing. Engineering includes Software Engineering and Eng. Marketing includes Product Marketing. Combined labels can match several groups. An unfamiliar supplied label becomes **Other**, and missing data becomes **Unknown**. Titles and descriptions do not determine the department.

These filters work across providers, layouts and historical postings even when the corresponding columns are hidden.

## Sort and page through results

Jobs initially puts the most recently discovered openings first. Boards puts the most recently added sources first. Use **Sort → Add sort** to choose fields and directions in priority order, up to five. Drag or use the keyboard to change precedence. **Reset sort** returns to the default order.

- For jobs, sort by Job, Company, Provider, Workplace or Discovered.
- For boards, sort by Company, Provider, Last refreshed or Added.

Filters and sorting apply before totals and pagination. The footer shows the displayed range, total and current page. Use **Previous** and **Next** or choose 10, 25 or 50 rows per page. The default is 50. Changing page size starts at page one.

When the same job collection is loading a new search, filter or sort order, the previous results can remain visible. Read and selection actions wait until the new results arrive. A different board or Inbox scope loads its own results.

## Change the layout

Switch between **Table** (default), **List** and **Cards** without rebuilding your search. The app renders visible items and a small buffer as you scroll. Selection still applies to the whole displayed page. [Job selection](jobs.md#mark-several-jobs-read-or-unread) and [board selection](boards.md#act-on-several-boards) have different controls.

In Table, click a sortable heading or Shift-click to add another sort. Drag a column label to reorder it or drag its edge to resize it. Open the column options menu or right-click a heading to insert or replace a column, move it, pin it, hide it or adjust its width.

**Columns** lets you search for fields, change visibility, **Reset columns** or **Unpin all columns**. Country, Region, Department, Board and Discovered start hidden on job tables. Added starts hidden on Boards. The browser remembers column preferences separately for Inbox, Jobs and Boards.

**Fit column to data** sizes one column. **Fit table to window** distributes the available space. The table also fits when it opens, the available width changes or columns appear or disappear. Manual widths last until the next fit. Narrow tables scroll horizontally once columns reach their minimum widths.

## Keyboard shortcuts

| Action                                             | Shortcut            |
| -------------------------------------------------- | ------------------- |
| Open or close Filter outside a text field          | Ctrl+Shift+F or ⌘⇧F |
| Open or close Sort outside a text field            | Ctrl+Shift+S or ⌘⇧S |
| Clear the rules on a focused Filter or Sort button | Backspace or Delete |
| Open options for a focused column heading          | Shift+F10           |
