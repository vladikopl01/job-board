# Profile and interviews

[Profile](README.md#where-to-go) keeps one editable record of your experience. You can use it offline while the local server is running. It’s optional. [Apply](jobs.md#read-the-details-and-apply) still opens the employer’s form, and the app never sends your profile to an employer.

## Build a profile manually

1. Choose a starter section or **Add section**. Personal details, Work experience, Projects, GitHub, Education, Skills and Preferences are starting points. You can also create a section such as Publications.
2. Choose **Add group** beside a section heading to group work by employer or project. For example, put successive roles at one employer in the same group. Keep independent GitHub contributions under their own projects.
3. Choose **Add statement** under a group or section. Enter one fact or a position such as “Restaurant manager” and choose the checkmark to save.
4. Open the **…** menu beside the statement and choose **Add dates**. For **Start date** or **End date**, select a year and month, then choose a day, **Use Jun 2024** or **Use 2024**, depending on how much you know. For ongoing work, choose **Present** as the end date. **Clear date** removes a date. Choose **Save**.
5. To add an achievement, open the position’s **…** menu and choose **Add statement**. You can add several achievements and give each one its own details. For instance, under “Restaurant manager” add “Trained three new managers” and then describe the handover checklist under that achievement.

When you [update an older workspace](../README.md#local-data-and-migrations), a title becomes a statement and any distinct description becomes a child statement. Dates and existing children stay with the original entry.

### Change or remove a statement

Open **… → Edit statement** to change the text. Use **Edit dates** or the calendar beside the dates to change just the period. [Date format](settings.md#general) changes how dates appear. Choose the checkmark at the end of the row to save. **Escape** or clicking outside discards an unsaved edit.

After a successful edit the row briefly fades unless you prefer reduced motion. **Undo** beside the statement restores its previous value. Each statement keeps one manual Undo during this visit. A later change to that statement replaces or invalidates it. Leaving Profile clears these temporary values.

Open the menu beside a statement to **Move** it into another section, group or statement. Its children move with it. **Delete** removes just that statement after confirmation. Its children move up one level. The menu beside an employer or project name acts on that group. **Ungroup** keeps the statements in their section. Rename or reorder sections from their menus. Before removing a populated section, review what it contains and choose whether to move its contents or delete them. No agent runs for these actions.

If saving fails, keep the editor open, check the message and retry. If another tab changed the statement, compare the saved value with your draft before choosing **Replace saved statement**. Press **Escape** to keep the saved version. If a move or deletion closes your editor, copy the recovered text before dismissing it or leaving Profile.

## Start an optional interview

[Set up Codex](../README.md#optional-codex-and-github-setup) to use the interviewer. On wider screens, **Interview** stays open beside Profile. Opening Profile doesn’t start an interview. **Add section** stays above the editor, and you can switch between **Interview** and **History** at the top of the right panel. The panes start at equal widths and scroll independently. Drag the divider to adjust the split. It snaps near the midpoint and leaves at least a third of the width for each pane. You can also focus the divider and use the arrow keys. The split lasts for this visit to Profile.

On narrow screens, choose **Interview** below the editor to open it over Profile. Close it to return to the selected entry. Resizing keeps your draft and source choices. If Settings is open when you resize, close it to return to the interview. Send or copy any unsent text before closing or switching interviews.

To focus on a topic, choose **Add context** from the menu of a section, group or statement. Expand **Selected context** to see the entry while you write.

Opening the panel, typing and viewing [Usage](settings.md#agent-usage) do not start a model request. You can take any of these paths.

- Write a message and choose **Send** or press **Enter**. Use **Shift+Enter** for a new line.
- Leave the message empty and choose **Start interview** for a guided question.
- [Connect sources](#choose-sources), type any directions in the message box and choose **Research sources** beside **Sources**.

Choose **Model** beside the usage gauge to select a model from your local Codex CLI. [Settings → Models](settings.md#models) lets you shorten the list.

Open **Reasoning** or the current level beside **Model**. Drag the slider or use the arrow keys to step through the levels this model supports. **Home** and **End** jump to the lowest and highest settings. The reset arrow restores the model default. If Codex doesn’t identify the default level, the slider has a separate **Default** stop. Switching models resets reasoning.

Your choices apply to messages, research, retries and resumptions for this visit to Profile. Work in progress keeps its original settings. If the options fail to load, choose **Retry loading models** or use the defaults.

Each request can use your Codex allowance. Codex may send current profile details, recent messages, selected source names and links, and evidence to OpenAI. Only provide information you’re comfortable sharing with that service. Source access and model execution are separate.

### Guide the conversation

The interviewer asks about specific decisions, contributions and outcomes. When you describe an achievement for a saved position, the interviewer can add it under that position. Choose **Skip question** to change direction or describe a different project. For instance, if you designed offline search while someone else built the index, say which part you owned. A useful follow-up is how people could tell which results were available offline.

Once you have two requests, a column of short lines appears along the left edge of the conversation. Hover or focus a line to preview the request and its reply. Click to jump to that request, including in older messages. With the keyboard, use the up and down arrows and press **Enter**. Navigation uses no Codex allowance.

During research the latest step stays visible. Expand it to check earlier steps. Once the run finishes, the final answer stays in the conversation. Expand **Worked for…** above it to review source checks, findings, access issues and links to saved changes. Older runs without a recorded duration show **Activity** and a step count. Replies without intermediate steps appear directly. Opening a summary uses no allowance.

Explicit statements and clearly attributable discoveries can appear in Profile as you go. Select an entry under **Saved to Profile** to inspect it.

When there are uncertain claims or proposed moves, **Suggestions** shows how many are waiting. Open it to review the wording and attribution, then **Accept** or **Dismiss** each change. You can switch between **Suggestions** and **Sources** while keeping a message in the composer. Only saved profile statements count as candidate facts.

You can edit, move, undo or remove a statement during the interview. A saved correction takes precedence over a delayed answer. The interviewer uses current facts for the next question. If you keep editing while it adapts, continue with another message when ready. An idle interview stays idle. To restore a removed detail, add it explicitly.

When the interviewer suggests wrapping up, choose **Keep exploring** or **Finish interview**. You can finish earlier once the current request has ended.

## Choose sources

Open **Sources** above the message box. The composer expands upward to show the list below the toggle. Closing it gives that space back to the conversation. The message box stays at the bottom. Scroll inside the controls to reach the last source or finish adding one. A faded edge indicates more content in that direction.

Open **Sources → Add source**, choose the type, fill in the field beside it and select **Connect source**. If a username or address needs correcting, the form focuses the field and explains the problem. Fix the entry and try again. Connecting a file saves and validates it locally.

The list shows the domain and path without the protocol or leading `www.`. Long addresses shorten at the end. The saved address stays intact. Click a name or its checkbox to include or exclude a source. The info icon beside the count explains what Codex may process and what happens when you disconnect.

Use the arrow beside a web address to open the full link in a new tab. The file icon beside an upload opens a read-only copy in the default app on the computer running Job board. Neither action changes your selection. Job board checks the saved upload and tries to remove the temporary copy after a minute. If the file won’t open, check the default app for that format. If the saved file has changed or is missing, disconnect it and upload the original again.

By default, **Send** includes the names and links of checked sources even when the list is closed. To review a specific source, ask directly in the message, for example “Check my LinkedIn profile for my job titles.” Codex can request a review of that source using your selection. This can take more than one model call. Uncheck any source you want to leave out before sending. If the list fails to load, retry or continue without sources.

Type `$` in the message box to pick a checked source. Each row shows the name, details such as the web address or file format, and the source type. Keep typing to filter. Use the arrow keys to highlight one and **Enter** or **Tab** to insert it. **Escape** closes the list. You can mention several sources in the same message, such as “Compare the dates in `$linkedin:sam` and `$file:My-CV.pdf`.” With a connected GitHub account, use `$github:owner/project` to focus on one repository.

Mentions limit **Send** and **Research sources** to the named sources for that request. They leave your checkboxes unchanged. If a mention no longer matches, check the source, restore a hidden repository or replace the mention. Pasted links and source names in replies and activity open the page or connected file when clicked. A link in a reply never authorizes research.

To review all checked sources, leave out mentions and choose **Research sources** on the same line as **Sources**. On very narrow screens the button reads **Research**. Opening the list or selecting a source doesn’t start research. There are no scheduled scans.

| Source                             | Scope and recovery                                                                                                                                                                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub account                     | Enter your username. The local GitHub CLI can read attributable work in public and accessible private repositories, including projects owned by others. A survey prioritizes up to 20 repositories at a time. Mention a missed project by its `owner/repository` name. |
| GitHub repository                  | Provide the repository and optionally your GitHub username. Without a username it supplies project context only. A different signed-in identity never establishes authorship. If access fails, check CLI sign-in and repository permissions.                           |
| Personal website or social profile | Supply each public HTTPS page separately. A GitHub username never authorizes other profiles. Use a direct address without a query string or fragment. Redirects, sign-in walls and pages that need scripts can prevent extraction. Try a public page or a file.        |
| Employer website                   | Supply a public page for company context. The company’s work alone cannot establish your role.                                                                                                                                                                         |
| CV or other file                   | Use a nonempty UTF-8 text or Markdown file, or an unlocked PDF with selectable text, up to 5 MiB. PDF extraction covers up to 30 pages. Research reads up to 24,000 characters per source item. For a scanned or long document, supply the relevant text separately.   |

If LinkedIn asks for sign-in or blocks the public page, open **Sources** and choose **Add copy** next to its link. Select a PDF of your profile or a text export and choose **Connect source**. This saves the file as a separate source and adds its mention to your draft. Review the message and choose **Send** when ready. You can also paste just the relevant section.

You can leave Profile while the local server continues. Use **Stop** in the message box to interrupt work. During research, type a direction such as “Focus on acme/exporter” and choose **Send**. The red broken link icon (**Disconnect**) revokes future access and prevents delayed findings from being applied. Saved statements and uploaded originals remain. Manage originals in [Storage](settings.md#storage).

### Manage GitHub repositories

Open [Settings → Profile](settings.md#profile) and find **Repositories**. **Visible** projects appear first, followed by **Hidden** projects. The list includes saved groups, connected repositories, suggestions and exclusions. Select a name to open GitHub. Opening Settings doesn’t scan your account.

Enter `owner/repository` or its GitHub URL and choose **Add**. The project is saved locally and checked in **Interview → Sources**. You can mention it with `$github:owner/repository` right away. Adding it starts no research and makes no claim about your contributions. To identify your own work, use [Sources → Add source](#choose-sources) with a GitHub username.

If a repository is already connected, use its entry in **Sources**. For a hidden project, choose **Restore** first. If you mistyped the name, correct it and try again.

To leave a practice project out, choose **Hide** beside it. You can also choose **Hide repository** beside a suggestion or in the menu beside its group name.

The workspace remembers the exclusion. Research skips that repository, including work already queued. A reply still in flight for that repository cannot add findings. Groups named for that exact repository and their statements stay saved but disappear from the active profile and interview context. Mentions in other groups and earlier conversations stay where you put them. Review a section carefully before deleting it because the confirmation includes hidden groups too.

Choose **Restore** under **Hidden** to bring back saved groups and any direct connection in **Sources**. Restoring starts no research. If a change fails, check the message and retry.

To remove local repository data, choose the trash icon and check the counts before confirming **Delete**. This permanently removes matching profile groups and their statements, related suggestions, direct repository connections and any exclusion. Your GitHub repository, account connection and interview history stay intact. Future research can find the repository again. If the list changed, review the refreshed counts before trying again.

## Return to an interview

Choose **History** in the interview panel. Each topic shows its status and last update date together. Select a topic to open it. Hover over a shortened topic or focus it with the keyboard to read the full text. If you have no saved conversations, choose **Interview** to start one. Switching between **History** and **Interview** keeps **Sources** closed until you open it. A spinning icon beside History indicates work in progress. Scroll up or use **Earlier messages** to read older exchanges. Finished conversations remain readable. Send a message to continue an unfinished interview, or choose **History → Interview** for a fresh start with your current profile. A corrected fact stays corrected even if an old message still says otherwise.

- For paused or stopped research, check [Usage](settings.md#agent-usage) and choose **Resume research** when ready. A limit reset alone never resumes spending.
- An interrupted reply shows an error above **Retry**. Check the local server, Codex installation, model and sign-in, then choose **Retry**. After a server restart, the previous request can appear active for up to four minutes. A retry can incur additional usage if the provider had already processed the first request.
- If a source fails, the interviewer can continue with the other selected sources. Correct the source or try again with a smaller selection. For a sign-in page, [add a copy or paste an excerpt](#choose-sources). If an earlier review is paused, resume it or choose **Research sources** to replace it with a new review.

Sent messages, replies, suggestions and progress stay in the local workspace until you [delete the interview](settings.md#storage). Closing the panel discards unsent text. Reopening a topic never resends a message.
