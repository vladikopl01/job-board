# Settings

Open **Settings** at the bottom of the workspace sidebar. The window opens on **General**. Choose **Profile**, **Agent usage**, **Models** or **Storage** from the list on the left. On narrow screens the list runs across the top.

Use the arrow keys to move through the list and **Enter** or **Space** to open a section. Switching sections keeps your unfinished edits, Storage search and selection. Closing Settings discards unsaved edits. Press **Escape** or use **Close settings** to return to the workspace.

## General

- Choose **Light**, **Dark** or **System** under **Theme**. The change applies immediately and stays in this browser. **System** follows your device’s appearance.
- Choose **Date format** to change how dates appear in this browser. **System** uses your browser’s locale for timestamps and short month names in Profile. The other choices show dates like `14/02/2024`, `14 Feb 2024` or `2024-02-14`. A month without a day stays a month, such as `02/2024`. This changes only the display. If the choice fails to save, allow browser storage and try again.
- Change **Refresh on open** and choose **Save** to update the workspace’s [refresh interval](refreshes.md#refresh-on-open). If the interval fails to load, choose **Retry**.

The app checks Codex usage when you open **Agent usage** and measures local data when you open **Storage**.

## Profile

Use **Repositories** to [add a project to Interview sources, hide it, restore it or delete its local data](profile.md#manage-github-repositories). The list belongs to your local workspace. If it fails to load, choose **Retry**.

## Agent usage

Choose the gauge inside the [interview](profile.md#start-an-optional-interview) message box or **Usage** under **Settings → Agent usage**. On the first check, a placeholder beside the gauge gives way to the lowest remaining percentage. The button adjusts to fit the value. With reduced motion, only the text fades in. Open the gauge to see the precise value. The popover shows the available windows and reset times for the shared account. When Codex reports a separate limit for your chosen model, the interview gauge and research reserve use that limit. The Settings gauge uses the configured default model. A missing reset time means the provider did not supply it.

**Refresh** checks again without generating a reply. During the check the button is disabled, the icon spins and the previous figures stay visible. If you prefer reduced motion, the icon stays still.

To save some allowance for other work, enable **Reserve usage for applications** and enter a whole percentage from 0 to 100. Select the info icon next to the checkbox to see when research pauses. The reserve starts off. **Save** appears when you change the setting. If saving fails, your previous reserve stays in effect. Correct the value or retry.

For example, with a 20% reserve, research pauses when the five-hour allowance reaches 20%, even if 70% of the weekly allowance remains. A request already running or other activity on the account can take you past the threshold.

| Situation                               | What happens                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Any reported window reaches the reserve | Background research pauses. You can still send messages while the account allows it.                                                                               |
| **Usage unavailable**                   | Research pauses if the reserve is enabled. Otherwise research can continue. Check [Codex sign-in](../README.md#optional-codex-and-github-setup) and refresh usage. |
| Account limit reached                   | Research stops. Check the reset time when available. The app preserves the topic and discoveries and never switches to another model on its own.                   |

Choose **Resume research** in the interview to recheck the allowance and continue. Checking usage, sending a direct message or waiting for the reset leaves paused work paused.

## Models

Uncheck a model to hide it from the [interview picker](profile.md#start-an-optional-interview). Check it again to bring it back. Changes are saved in this browser. If the list fails to load, check your local Codex installation and choose **Retry**.

Hiding the selected model resets the next request to the Codex defaults for model and reasoning. Work in progress keeps its original settings. The default option remains available even if you hide every named model. Your Codex configuration stays the same.

## Storage

**Settings → Storage** estimates the size of your local workspace. Placeholders mark the total, bar and category rows while the first measurement runs. Select a row with a chevron to expand that category across the bar. The header shows the category’s size and share of the workspace. Each measured, nonempty segment has a minimum visible width. Sizes and percentages always come from the underlying measurements.

Pause over a segment to reveal its row and size. Once the preview opens, move between segments to switch immediately. Hovering over a row also highlights its segment. The other segments dim and the header previews the item’s size and share of the current view. Keyboard focus on a row works the same way. Leave the bar and list to see the total again. A fading edge indicates more items to scroll through. Scroll the list to see the last row above the footer. In a short window, scroll the whole Storage panel to reach the list and footer together.

Moving into a category or **Other** slides the list in from the right. Going back reverses the direction. With reduced motion, lists change in place.

The largest items appear individually. Open **Other** to inspect the rest, or search the whole category. Press **Escape** in the search field to clear the query. If the search finds no matches, **Clear search** also returns focus to the field. Searching keeps the category total and any selected items. If the view hides selected items, the count tells you how many. The confirmation lists the entire selection. Use **Clear selection** to start over or **All storage** to return to the overview.

| Category         | What you can manage                                                                                                                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Indexed jobs     | Board records, retained postings, read state, refresh history and settings. Use **Open Boards** for [board management](boards.md#stop-tracking-a-board).                                                             |
| Profile          | Saved sections, groups, statements, source information and preferences. Use **Open Profile** to [edit or remove entries](profile.md#change-or-remove-a-statement).                                                   |
| Saved interviews | Select one or more topics, choose **Review deletion** and inspect the list. **Delete permanently** stops active work and removes those conversations, suggestions and progress. Saved statements and uploads remain. |
| Uploaded files   | Review the selected originals before deleting. Deletion also disconnects the source and removes its extracted text cache. Saved statements and conversations remain.                                                 |
| Cache            | **Clear cache** is available for rebuildable PDF text. Review the files and choose **Clear selected files** to confirm. The next research request can recreate the text from the original.                           |

Cancel a review to leave the data intact. The app never clears history based on its age or size. A [cached posting](refreshes.md#read-the-result) is part of the index and survives cache cleanup.

Sizes combine the logical contents of database records with file lengths. SQLite indexes, unused pages and journals mean the database file may stay the same size after deletion. If measurement fails, the app labels incomplete totals and provides **Retry**. A partial cleanup can leave some files in place. Check file access and the original PDF, then review the remaining selection before retrying.

Deletion affects this local workspace. The app requests ephemeral Codex sessions. Codex diagnostics, provider retention and copies outside the workspace are separate. See the [provider notes](../packages/ai-codex/README.md#data-and-limits) for what was verified.
