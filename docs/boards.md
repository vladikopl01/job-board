# Company boards

[Workspace guide](README.md) · [Refreshes](refreshes.md) · [Search and filters](discovery.md)

A board is one company's source of job postings. **Boards** starts with **Status** set to **Active**. Choose **Archived** to find sources you stopped tracking, or pause or remove the condition to see both.

## Add a board

1. Choose **New** and paste the HTTPS address of the hosted board. Individual job links, application links and custom company domains are unsupported.
2. Leave the company name empty to use the suggestion, or enter your own name of up to 120 characters.
3. Save. The board appears immediately and the app queues its [first refresh](refreshes.md). If indexing fails, the board stays saved and you can retry.

| Provider | Example board URL                         |
| -------- | ----------------------------------------- |
| Ashby    | `https://jobs.ashbyhq.com/ramp`           |
| Lever    | `https://jobs.lever.co/moonpay`           |
| Lever EU | `https://jobs.eu.lever.co/ExampleCompany` |

The name suggestion starts with the board key from the URL. After you stop typing, the app tries to improve it using the hosted page's metadata. A late response never overwrites your text. Clearing your name restores the suggestion. You can save while the lookup is pending or offline.

The lookup reads up to 256 KiB within four seconds, follows no redirects and runs no page scripts. A suggested name alone says nothing about whether the board publishes a usable feed.

### URL cleanup and duplicates

The app removes surrounding whitespace, the default HTTPS port, a trailing slash, query parameters and fragments. The cleaned URL can be up to 2,048 characters. A board key can contain ASCII letters, digits, internal spaces, `-`, `.`, `_` and `~`, except for the keys `.` and `..`. Spaces appear as `%20`, as in `https://jobs.ashbyhq.com/Hyperliquid%20Labs`.

The board key keeps its case. Lever and Lever EU are distinct sources. Two boards can share a company name, but a given source can only be saved once, even in the archive. Adding a duplicate lets you find the existing board or explicitly restore an archived one. The existing name and status stay intact.

## Open or update a board

Select a board row or card, or follow a company name from a job. The board page (`/boards/[id]`) shows the source link, refresh details, management actions and jobs from that board alone. Active boards open on current jobs and archived boards on History.

Use **Update** on an active board to edit its name, URL or both.

| Change                                   | Result                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rename or save an equivalent URL         | The same board keeps its postings, read state and refresh history.                                                                                |
| Switch to a different source             | The board page keeps its address and starts indexing the new source. The previous source moves to Archived with its own jobs and refresh history. |
| Enter a source already tracked elsewhere | The app rejects the duplicate. You can correct the form without losing your edits.                                                                |

Add and Update stay open during a save. If it fails, you can correct the values or retry.

## Stop tracking a board

If all your boards are archived, choose **View archived boards** from the empty Active list to find one to restore.

- **Archive** cancels outstanding refreshes and moves its postings out of Open and Inbox. You can still search them in [History](jobs.md#find-a-previous-posting).
- **Restore** brings back the board and its retained index, including unread jobs still marked open. Use **Refresh** to check for changes right away. Restoring alone starts no request.
- **Delete** is available on an archived board's detail page. **Confirming permanently removes the board, its postings and its refresh history.** You return to archived boards. Adding the source again starts a fresh index.

## Act on several boards

In Table, select individual checkboxes or use the header checkbox for the displayed page. The footer shows the selected count and applicable actions. **Refresh** and **Archive** affect selected active boards. **Restore** affects selected archived boards. A mixed selection can offer all three.

The **Refresh** button in the main toolbar checks every active board, even when filters hide some of them. Use the footer for selected boards only. Clear the selection with **×**. Changing the page, page size, search, filters, sort order or layout also clears it.
