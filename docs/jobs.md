# Inbox and Jobs

[Workspace guide](README.md) · [Search and filters](discovery.md) · [Refreshes](refreshes.md)

**Inbox** is the queue of openings you have yet to review. **Jobs** is the library of everything the app has indexed and retained. Reading a job changes its read status. Availability depends on the source and the board's archive state.

## Review the Inbox

New postings start unread. Inbox includes unread, available postings on active boards. Its sidebar and header counts cover the entire queue, even when a search narrows the displayed page. If updating the count fails, the last known count stays visible with a retry option.

1. Open a row, card or title to read the posting in an overlay. A successful visit to the reader or full posting marks the job read once. Prefetching a posting leaves it unread.
2. Use **Previous** and **Next** to move through the displayed page. The unread count changes as you go, while the page underneath stays in place. **Expand** opens the full local posting at `/jobs/[id]`.
3. Use **Mark unread** to keep a job in the queue. That choice survives updates during the current visit. Opening the posting again marks it read again.
4. Close the reader to return to the previous list position. The list catches up with changes, and focus returns to the job or another available result.

An empty Inbox offers **Browse open jobs**. To revisit something you already read, open **Jobs** or choose **Previously read jobs** on Dashboard.

## Read the details and apply

The reader uses the saved description. It preserves headings, lists, emphasis and links where available, strips scripts and embedded media, and falls back to plain text. The app can rebuild older Lever descriptions from retained source data.

Cards show one location and List shows up to two, with a count for the rest. Details include all locations, workplace, employment type, department, team and compensation when supplied. Pay can appear as an employer summary, range or tier. If the format is unfamiliar, use the employer link. The app keeps the original currency and pay period.

| Action               | Result                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| Company name         | Opens that company's [board page](boards.md#open-or-update-a-board) and its jobs                    |
| **Employer posting** | Opens the original listing on the employer's website                                                |
| **Apply**            | Opens the employer's application URL in another tab. You complete and submit the application there. |

In Table, the envelope marks a job read or unread. The adjacent paper plane opens **Apply**. Hover over either action or focus it with the keyboard to see its name.

You can use **Apply** directly from Table, List or Cards without opening the reader, changing read status or selecting the row. The app does not generate materials, fill the form, submit it or record an application. A retained posting can outlive its external links.

## Mark several jobs read or unread

- **Table** has row checkboxes and a header checkbox for the displayed page.
- In **List** or **Cards**, choose **Select** and click a job's body to toggle its selection. Title links, company links and individual actions remain available.

With jobs selected, the footer offers **Select all**, **Mark read** and **Mark unread**. **Select all** covers the current page only, up to 50 jobs. Arrow keys move between actions. **×** clears the selected jobs. In List and Cards, **Done** exits selection mode. **Escape** clears selection and exits.

Switching layouts preserves selected jobs on the same page. Opening the reader, changing the result set or moving to a different page clears the selection. Jobs arriving during a refresh stay unselected. A successful bulk write clears the submitted selection. A failed write keeps the selection available for retry.

## Find a previous posting

Jobs starts with **Availability** set to **Open**, which includes both read and unread current postings. Use **Read status** to narrow the results.

- Choose **History** to find unavailable or superseded jobs and postings on archived boards. Dashboard's **Posting history** link opens this view directly.
- Pause or remove **Availability** to search across both open and historical postings. [Search and filters](discovery.md) work on the retained local data.
- Restoring an archived board returns its still-current jobs to Open. Ordinary refreshes, restarts, archiving and restoring preserve read status. Historical jobs never contribute to the Inbox count.

Older `/jobs?view=unread` links redirect to Inbox. Existing Open and History links still work. The old Open-only `readStatus` URL setting is ignored on History, where the current Read status filter is available.

## Treat as new

Use **Treat as new** on an open posting when an employer has reused the same listing for a different position. Confirming keeps the original in History as superseded and creates a separate unread posting from the saved details. This is a local correction and requires no provider request. If the app already observed the job disappear and return, it [separates the records automatically](refreshes.md#when-a-job-returns).
