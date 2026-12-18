# Job board guide

Job board tracks openings from companies you choose. It stores a copy of each posting on your computer, so you can review new jobs, search past openings and follow the employer's application link. The current app works without an account, AI subscription or candidate profile.

## First visit

1. [Run the app locally](../README.md#run-locally). Keep the local server running while you use the workspace.
2. Open **Boards → New** and paste a company's [Ashby or Lever board URL](boards.md#add-a-board). Saving starts the first refresh.
3. Open **Inbox**. Click a job title to read it, then use **Next** to review more openings. Closing the reader removes the jobs you read from the unread list.
4. Choose **Apply** to open the employer's form in another tab. You fill it out and submit it there.

## Where to go

| Destination                                  | What you can do                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Dashboard** · `/dashboard`                 | Check the unread and active board counts, investigate failed refreshes, revisit read jobs and open posting history. |
| [Inbox](jobs.md#review-the-inbox) · `/inbox` | Work through unread openings on active boards. Mark several jobs read or unread together.                           |
| [Jobs](jobs.md) · `/jobs`                    | Browse open jobs, including ones you've read. Find past postings through the Availability filter.                   |
| [Boards](boards.md) · `/boards`              | Manage sources, open a company's jobs, refresh boards, archive, restore or permanently delete them.                 |
| [Profile](profile.md) · `/profile`           | Edit your experience, add sources, start an optional interview or revisit an earlier topic.                         |

The root URL and the **Job board** name take you to Dashboard. A failed Dashboard query has its own retry action. If **Source health** reports a problem, open the affected board and check its [refresh status](refreshes.md#read-the-result).

Use the [search, filters and table guide](discovery.md) to narrow results, sort by several fields, change layouts or customize columns. The controls work across Inbox, Jobs and Boards.

## Settings and saved state

Each destination has one title in the page header. On desktop, use the button to the right of **Job board** to collapse the sidebar. When collapsed, the button sits directly above the **Dashboard** icon. Use it again to expand. You can also press **Ctrl+B** (**⌘B** on Mac). The icons stay in place, including **Settings** at the bottom. Pause over an icon to see its name. Once a tooltip opens, moving to the next icon shows its name immediately. You can also tab to an icon to read its name.

On narrow screens, open the drawer from the page header. Choose a destination, use the button at the top of the drawer or press **Escape** to close it. The drawer leaves your desktop preference unchanged.

Open [Settings → General](settings.md#general) to choose a theme, set the date format or change how often boards refresh when the app opens.

| Where the app remembers it | What persists                                                                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local workspace            | Boards, postings, read state, refresh history and the [refresh interval](refreshes.md#refresh-on-open). See [local data and migrations](../README.md#local-data-and-migrations).          |
| This browser               | **Light**, **Dark** or **System** theme, table column preferences per collection and the desktop sidebar position. System follows the OS by default. The sidebar cookie lasts seven days. |
| Current URL                | Search, filters, sort order, layout, page, page size and the posting open in the reader. A bookmark restores the view against the current local data.                                     |

Your profile, connected sources, uploads, saved interviews and optional research reserve also persist in the local workspace. Use [Settings → Profile](settings.md#profile) to manage repositories, [Models](settings.md#models) to choose which models appear in interviews, [Agent usage](settings.md#agent-usage) to check limits and [Storage](settings.md#storage) to inspect local data or review a deletion.

If the app asks you to update local storage, use the copy icon beside `pnpm db:migrate`. Run the command from the project directory, then retry the original action. If clipboard access is blocked, copy the selected command manually. See [local data and migrations](../README.md#local-data-and-migrations) if the update fails.

You can read and search indexed jobs, edit Profile and revisit interviews offline while the local server is running. New openings, company lookups, public sources, account checks and Codex inference can use the network.

## Design explorations

[Applying to jobs](explorations/applications.md) explores optional AI modes, employer research, tailored materials and review of individual answers. These workflows are still under discussion. The [interview examples and writing references](explorations/profile.md) explain the intended relationship between a maintained profile and future applications.

The [roadmap](../openspec/roadmap.md) covers broader plans, including classification, application tracking and interview preparation. [OpenSpec](../openspec/specs/) holds the behavior specifications. The [changelog](../CHANGELOG.md) records releases.
