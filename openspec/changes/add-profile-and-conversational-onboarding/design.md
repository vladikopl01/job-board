## Context

The [proposal](proposal.md) extends the [Profile workspace](../../roadmap.md#profile-workspace). The original shell had four destinations, a Settings popover and employer Apply links. SQLite holds boards, postings, refresh settings and board tasks. The server already coordinates refreshes across tabs. Its queue assumes a board identity and a repeatable feed read. An interrupted interview may already have incurred a charge.

The [local Codex provider](../../architecture.md#optional-local-codex-integration) is planned. The manual editor can ship independently. The interview needs the provider's first working execution path and a separate way to check the same account's limits.

## Goals / Non-Goals

**Goals**

- Keep personal facts editable offline and give the candidate's corrections precedence during ongoing work.
- Bound the amount of history loaded into the browser and the context sent to each model turn.
- Make the start, scope, cost, interruption and resumption of agent work visible and controllable.

**Non-Goals**

- Application forms, per-posting instructions, document generation, submission modes and job classification stay in their respective roadmap themes.
- No scheduled scans, separate worker, shared user service, general agent platform or permanent profile revision history.

## Decisions

### Put the editor first

Add `/profile` to the [workspace navigation](specs/workspace-navigation/spec.md) and breadcrumb resolver. Keep the shared refresh and unread state. Render the top-level heading once in the shell. Keep Profile actions above the independently scrolling sections. A keyboard-accessible divider adjusts the split between those sections and the interview for the current visit. Start evenly, enforce a one-third minimum on both sides and snap drags within one percentage point of the midpoint. Keep the thin scrollbar gutter separate from the divider. In the sidebar, the toggle travels from the trailing edge of the brand row to the center of the collapsed rail. Offer optional sources and a blank interview from the empty profile. A mandatory setup wizard would interrupt candidates who only use the index.

Keep the selected statement visible beside the interview. On narrow screens, open a focused panel with a return path to that statement. Reuse the [workspace controls](../../../DESIGN.md), keyboard patterns and reduced-motion behavior.

Open [Settings](specs/workspace-appearance/spec.md) in one dialog from the sidebar footer. General contains appearance, a per-browser date format and refresh timing. Format calendar values at their original precision. Store normalized dates independently of the browser preference. Agent usage and Storage load on first selection and stay mounted for the rest of that visit to preserve drafts and the Storage path. Use vertical tabs beside the active panel on desktop and horizontal tabs above it below the workspace breakpoint. Keep the dialog outside the mobile drawer so the drawer can close independently. Restore focus to the visible opener when Settings closes.

Use TanStack Form and shared Zod schemas for edits. Choose a year, month or day directly in the calendar and format only the displayed value. Treat the input and Save as one focus boundary. Leaving it or pressing Escape abandons the draft. A failed save keeps the input available for retry. Keep one previous text and the revision returned by Save per edited statement in the mounted Profile view. Undo writes only against that revision. Another write invalidates it. This keeps Undo local to a visit and avoids storing replaced wording long term.

### Store facts separately from interviews

Use Drizzle tables in `packages/db` for ordered sections, groups and statements with stable IDs. Employer groups can hold dated roles and shared projects. Each statement has an optional parent in the same section and group. Each row has one text value. When upgrading an entry with both a title and a description, keep the original ID, dates and children on the title. Give each distinct description its own child ID and redirect any pending edits to that child in the same migration. Previously saved interview suggestions can also supply both fields, so persist those as a parent and child in one transaction. Move a whole branch in one transaction, rejecting cycles. Deleting a single statement promotes its children. The interview sends the relationships alongside the current facts. For an addition, the optional statement ID identifies an existing parent whose revision must still match. A project can span roles through its own dates and nested statements. Give each entry one home so a move changes its parent and order without synchronizing copies. Keep independent GitHub work separate. Preserve calendar precision, actual titles and team attribution. Permit custom text and Markdown alongside contact and timeline fields.

[Profile](specs/candidate-profile/spec.md) owns the read that selects maintained facts by section or statement. Keep suggestions, source access, interview messages and pending work in separate records. A transcript search could revive obsolete claims. A source foreign key with cascading deletion could erase employment. Neither belongs in the selection path.

Validate commands in Node Route Handlers with the workspace's loopback and same-origin checks. Use private, uncached responses. Keep personal text out of URLs and diagnostics. Apply moves, removals and revisions in short transactions, invalidating affected TanStack Query reads after commit. Reject stale manual writes with the latest value and preserve the draft.

Store normalized GitHub repository names separately from the retained statements. Exclude exactly matching groups from active context. Enforce exclusions before prioritization, when resuming research and before admitting late results. Preserve the full section in destructive previews.

Use request boundaries from saved messages to group activity. Persist elapsed time on the final message in each new run. Historical records lack duration and can include interim interviewer replies, so keep the last answer visible and count preceding steps. The disclosure reads existing progress and saved changes locally. It never requests model reasoning or another summarization turn.

### Carry corrections into the same interview

For each [interview](specs/profile-interviews/spec.md), keep the topic, current question, ordered messages and progress. Assemble each turn from the relevant current facts, a bounded portion of this conversation and the candidate's latest instructions. Ask one question about a concrete constraint, contribution or outcome. Validate the reply, proposed factual changes and suggestions separately before displaying a summary with links to affected statements.

Record which revisions the turn used. A committed edit, move, Undo or removal updates the active interview with the affected IDs and change type. Resolve current values at use time. Send the correction to an active turn if supported, otherwise consume it before continuing the same interview. Ignore stale questions and conflicting writes, including attempts to recreate a removed subject under a new ID. Keep independent findings. An idle or paused interview receives the correction on its next authorized turn. Typing and saving alone spend no allowance.

For example, after the [offline search correction](../../../docs/explorations/profile.md#editing-during-an-interview), ask how the candidate communicated offline availability. A late claim that they implemented indexing must fail the revision check.

Load recent messages first using a stable sequence cursor and limits on count and bytes. Fetch older pages on demand, preserve the scroll anchor and evict distant pages. Return request sequence numbers alongside each page. Reuse loaded messages for previews or fetch bounded excerpts by interview and request. A jump to an unloaded request opens a new window at its sequence. Virtualize long lists and isolate updates to the active reply. Rendering fewer rows alone would still leave the full history in memory.

### Give each accepted request one execution

Persist the candidate message and its request identity together. Claim one active turn per interview atomically. Duplicate submissions observe the same work. Use a separate profile task record and the server's existing pattern of bounded, awaited work after responding. A board refresh cannot represent agent spending, steering or a pause for account limits.

Process research in bounded steps. Persist progress, scope, priorities, the next topic and the pause reason between steps. Check new instructions and authorization before continuing. Poll local status while active. Navigation can detach the view without interrupting the work. Reads never dispatch it.

Check ownership, cancellation, source authorization and target revisions again when committing results. Stop invalidates ownership before attempting process cancellation. A lost lease, timeout, malformed result or restart leaves an incomplete turn with explicit retry. Never replay a possibly billed request automatically. Keep network and model work outside SQLite transactions.

### Isolate model execution and source access

Follow the [provider plan](../../roadmap.md#local-codex-provider) in `packages/ai-codex`. Verify the official SDK against the pinned AI SDK Core contract, local authentication, structured responses, cancellation, tool restrictions and session retention. Use a focused `codex exec` runner only for a documented gap. Accept real stream events or one completed result. Verify that unrelated project files, instructions, tools and credentials are inaccessible. Explain possible remote inference before sending personal data.

Read the visible model catalog through the local app-server on demand. Carry the selected model and reasoning with each worker claim, including explicit retries and resumptions. Use that model for the usage window and reserve check. Keep the request options in the current Profile visit. Store hidden model IDs separately in browser preferences shared by Settings and the picker.

Resolve checked source IDs on the server for ordinary messages. Narrow the selection to explicit source mentions when present, including on retry. Give the interviewer numbered names, addresses and mention tokens, excluding disconnected sources and hidden repositories. For explicit lookup requests the interviewer can return source numbers, which resolve only against that turn’s selection. Run those through the existing research queue. An evidence pass cannot request new sources.

Keep [research](specs/profile-research/spec.md) in the web feature. Give the model bounded evidence and typed choices for the next investigation. The server enforces access. Use read-only GitHub CLI operations for the authorized account scope and attribute contributions to the supplied identity. Inspect relevant public and accessible private history without cloning entire repositories. Treat each supplied website, social profile and named employer separately. Bound retrieval, validate destinations and redirects, and handle inaccessible pages per source. Only allow one canonical redirect to the same public LinkedIn profile. Offer a separate candidate-supplied document when access fails.

Build the local repository list from groups, suggestions, direct connections and exclusions. Compare a digest of the reviewed records and profile revision inside the deletion transaction. The exclusion is reversible. Deletion is local and permanent.

Stage size-limited uploads under the configured data root using generated IDs. Validate the file format and extract text without executing embedded content. Treat source text as untrusted evidence. A link or instruction inside a source cannot grant permission. A disconnect invalidates in-flight access to that source and preserves accepted facts.

Admit explicit candidate statements and clearly attributable new findings progressively. Keep uncertain conclusions and significant changes to existing organization as suggestions. An independent repository contribution starts in GitHub. Its owner alone cannot establish an employment relationship.

Track previously examined evidence by stable source identifiers where available, independently of profile entries. Remember the last manual correction or removal revision so that later imports can distinguish new work from potentially repeated claims. If earlier evidence could describe a removed fact, offer it for review, including when it comes from a second source. Exact text matching would miss paraphrases. Keep no archive of deleted statements. A deliberate request to add the fact again remains valid.

### Check the reserve before autonomous work

Read [account limits](../../../docs/explorations/agent-usage.md#provider-support) separately from generation. Verify the app server's `account/rateLimits/read` support and account identity in the chosen runtime. A turn's token count cannot establish the remaining subscription allowance. Treat missing, stale or mismatched information as unavailable. Share the result and [Usage popover](specs/agent-usage/spec.md) across Settings and agent surfaces.

Persist one optional percentage, initially disabled. Check the latest saved policy and applicable windows before each autonomous step. Pause at equality, below the threshold or when an enabled reserve cannot be evaluated. A direct message has separate authorization and leaves paused research paused. Provider exhaustion always stops further work. Preserve progress and recheck on explicit resume.

### Measure and manage local data in place

Compute the [Storage](specs/workspace-storage/spec.md) overview and details from the same measurements. Assign each stored item to one category. Sum logical SQLite payload bytes and actual file lengths once per file. Label estimates and incomplete results. SQLite indexes, free pages and journals make exact per-item disk recovery unreliable.

Keep the header and bar mounted while changing the selected scope. Use its total as the denominator, group small items under Other and search the underlying items. Use a shared segmented bar with rounded end segments. Flex sizing reserves a visible minimum for small segments. The header and rows use the original byte totals. The first bar preview waits for the tooltip delay. While it is open, switching segments is immediate. Reserve a consistent scrollbar gutter across list sizes. A pointer preview takes precedence over keyboard focus, and leaving restores the focused share or the current total. Preserve category identity through accent shades, labels and focus. Search must not inflate totals.

Allow cache cleanup only for explicitly rebuildable files. Hide cleanup when none exist. Keep original records under their own reviewed actions. Deleting interviews invalidates pending work and removes their messages and progress together. Recount after partial failures and allow retry. Explain which local records deletion covers and any separate provider retention verified during integration.

## Risks / Trade-offs

- A request in progress can exceed the reserve → Bound each step and disclose the limit before enabling the setting.
- A new source can describe previously removed work in different words → Prefer a suggestion when identity is ambiguous, at the cost of occasional review.
- A provider may expose fewer controls or limits than expected → Test isolation and usage independently. Keep manual work available and report unavailable capabilities explicitly.

## Migration Plan

1. Test additive migrations on empty and populated temporary workspaces. Verify the existing index, read state, refresh history and settings survive unchanged.
2. Require the existing explicit `pnpm db:migrate` step. Start with an empty profile, no authorized sources, no running tasks and the reserve off. Introduce the editor before activating optional integration paths.
3. For rollback, stop active work and return to the previous compatible build after verifying it can read the unchanged board tables. Leave new tables and uploads intact. Restore a matching pre-upgrade copy only if needed, preserving newer candidate data separately.
