# Refreshes and posting history

[Workspace guide](README.md) · [Boards](boards.md) · [Inbox and Jobs](jobs.md)

The app shows the last successful local index while it checks for changes. A failed or incomplete refresh leaves that index and its last successful refresh time intact.

## Refresh on open

Opening or reloading the app checks each active board. A board qualifies if it has never been attempted or if the minimum time since its last attempt **started** has elapsed. The default is **1 day (24 hours)**. Manual and failed attempts both count.

For example, if you manually refresh a board at 3 pm on Monday and it fails, opening the app at 9 am on Tuesday still shows the previous index. You can retry manually. With the default setting, the next automatic attempt becomes eligible at 3 pm on Tuesday.

In **Settings → General → Refresh on open**, choose a positive whole number of hours or days and select **Save**. The change applies on the next open or reload. Leaving a tab open past the interval, switching pages, refocusing a tab, reconnecting and searching locally do not start provider requests.

## Refresh now

| Action                                             | Boards checked                                           |
| -------------------------------------------------- | -------------------------------------------------------- |
| Add a board or change its source                   | The new source, as soon as the board is saved            |
| **Refresh** on a board                             | That active board                                        |
| **Refresh** in the Boards table selection controls | Selected active boards on the current page               |
| **Refresh** in the Boards toolbar                  | All active boards, regardless of search, filters or page |

Manual refreshes bypass the interval. Provider rate limits still apply. Requests for the same board share queued or running work. Up to two boards refresh at once and the rest wait in a queue saved locally. Keep the local server running for the work to finish.

## Read the result

Open the board page or use List or Cards to see the last success, result counts and errors. The Refresh button shows activity. The previous successful result stays visible while a new attempt waits, runs or fails.

| Result      | Meaning                                                                 |
| ----------- | ----------------------------------------------------------------------- |
| Added       | Newly discovered openings, initially unread                             |
| Updated     | Known postings with changed content, keeping their read state           |
| Cached      | Current postings checked and found unchanged                            |
| Unavailable | Previously open postings missing from a complete, successful check      |
| Up to date  | The provider was checked and no postings were added, updated or removed |

**Dashboard → Source health** links to active boards with failed or interrupted attempts. Use **Refresh** to retry. If the provider supplied a retry time, wait until then. The app does not repeatedly retry a rate-limited board.

Opening the app or requesting a refresh resumes queued work. After a server interruption, an attempt can still appear to be running. When the server next processes the queue after the attempt's two-minute ownership period expires, it marks the attempt interrupted and offers a retry. Archiving a board cancels outstanding work.

## How the app decides a job has closed

Only a complete, validated listing can move missing jobs to [History](jobs.md#find-a-previous-posting). A valid empty feed can close all current postings. An incomplete feed, duplicate posting references, invalid data or an exceeded limit leaves previous postings available.

- **Ashby** uses the public posting API first. If that API returns HTTP 404, the app reads the Ashby-hosted board and its individual posting pages.
- **Lever and Lever EU** use their respective regional feeds. The app reads pages until an empty page. If postings appear to have disappeared, it checks again and requires the same set of posting references before saving the result. A changing feed can still hide changes between observations.

Requests go to fixed provider origins without browser credentials or redirects. Each attempt allows 20 seconds per request, 90 seconds overall, 20 MiB across response bodies, 10,000 postings per traversal and 202 page requests including confirmation.

## When a job returns

The app tracks a posting by its board and provider reference for as long as it remains present. Changes to its title, description or other details update the same local record. Refreshing never deletes old postings.

If a reference disappears during a successful check and returns later, the app creates a new unread posting. The previous record keeps its own history. If an employer reuses a reference **between** checks, the app may see only an edit. Use [Treat as new](jobs.md#treat-as-new) to separate the two records.
