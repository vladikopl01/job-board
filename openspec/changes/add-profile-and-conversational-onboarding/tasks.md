## Manual profile and navigation

- [x] 1.1 Add ordered profile sections, groups and statements with stable IDs, dates and revisions in Drizzle. Test migration and reopening across unrelated careers, successive roles and independent projects in temporary SQLite workspaces.
- [x] 1.2 Implement validated local reads and mutations for creating, editing, reordering, moving and deleting entries. Test stale revisions, same-origin enforcement and rollback of a failed section move or deletion.
- [x] 1.3 Add Profile to the sidebar, collapsed rail, narrow navigation and shell breadcrumbs. Verify Dashboard remains the root and Inbox, Jobs, Apply and refresh coordination work without a profile or AI.
- [x] 1.4 Build the editable timeline, contact fields, preferences, GitHub contributions and custom sections. Test adding and reorganizing content, previewing a section removal and choosing to move or delete its contents.
- [x] 1.5 Implement inline Save, outside dismissal, Escape, retry, row feedback and one manual Undo per statement per visit. Cover focus moving to Save, concurrent changes, reduced motion and keyboard use.
- [x] 1.6 Add the maintained-facts selection for future use. Test that selecting relevant contributions preserves attribution, excludes removed facts and leaves other work intact.

## Local agent and account usage

- [x] 2.1 Verify the official Codex SDK against the pinned AI SDK contract, authentication, runtime selection, isolation, cancellation and retention requirements. Document any specific gap requiring direct CLI execution.
- [x] 2.2 Implement the server-only provider in `packages/ai-codex`. Exercise structured output, genuine streaming or single-result delivery, missing configuration, invalid results, timeouts and process cleanup with fixtures.
- [x] 2.3 Verify a separate account limit read for the same identity and implement the usage adapter. Cover missing windows, reset times, account changes and unavailable data without invoking generation.
- [x] 2.4 Add the shared Usage popover and Settings → Agent usage. Persist one optional reserve percentage, initially off. Test the lowest remaining percentage, keyboard dismissal and recovery from an invalid or failed save.
- [x] 2.5 Test the research policy across multiple windows, equality, unknown usage, provider exhaustion and direct messages. Ensure a reset alone can never resume spending.
- [x] 2.6 Let candidates choose a local model and reasoning level for the current Profile visit. Verify discovery, per-model usage and the arguments passed to Codex.
- [x] 2.7 Persist model visibility in this browser and share the catalog with the picker. Keep the configured default available and reset hidden selections.
- [x] 2.8 Offer a stepped reasoning slider for each model and verify drag, keyboard navigation, delayed loading and reset.

## Interviews and local history

- [x] 3.1 Persist interview topics, ordered messages, proposed changes and task progress independently of the profile. Test restart recovery and cursor paging with long messages and concurrent replies.
- [x] 3.2 Implement atomic request acceptance, bounded execution, ownership checks, cancellation and explicit retry in the Next.js server. Simulate duplicate tabs, an expired owner, invalid output and an interrupted paid turn.
- [x] 3.3 Add the optional first interview, Add context and Interview. Test composing before sending, starting without sources, returning to the selected statement and recovering when Codex is unavailable. Assert that opening or typing makes no model call.
- [x] 3.4 Assemble a bounded turn from the current profile, selected topic and active conversation. Test focused follow-ups, qualitative outcomes, team credit, skipping, switching topics and candidate-controlled completion with scripted interviews.
- [x] 3.5 Apply explicit facts progressively and expose an inspectable summary. Keep interpretations and proposed rearrangements separate until accepted. Verify unaccepted suggestions and raw conversations stay out of maintained-fact selections.
- [x] 3.6 Feed saved edits, moves, Undo and removals to the active interviewer. Exercise the offline search correction with a delayed conflicting reply and an unrelated finding. Verify the next question adapts and paused work stays paused.
- [x] 3.7 Add topic history, reopen, resume and start fresh. Verify resumed questions respect later corrections while the old exchange stays readable. Confirm reads never replay a request.
- [x] 3.8 Implement virtualized paging and updates to the active reply. Test scroll anchoring, bounded retained pages and ordered messages in a long interview.
- [x] 3.9 Keep Add section above the editor and align it with the always-visible interview panel and its History switch on desktop. Verify desktop resizing, the mobile sheet, source actions, draft retention and usage inside the composer.
- [x] 3.10 Keep the final reply visible and group each run’s activity behind one disclosure. Verify old transcripts, recorded timing, links to saved changes and separate requests.
- [x] 3.11 Add the request navigator with keyboard controls, preview cards and cursor jumps. Verify navigation without replaying work, equal pane widths, midpoint snapping and minimum sizes.

## Source research

- [x] 4.1 Add optional source entry, scope and inference disclosure, explicit authorization and disconnect. Persist access separately from profile facts. Test that entering one identity never authorizes other profiles.
- [x] 4.2 Implement bounded, read-only GitHub CLI research across supplied repositories and authorized public and private contributions. Use fixtures for historical changes, pull requests, issues, discussions, ambiguous ownership, account mismatch and denied access.
- [x] 4.3 Support supplied websites, social profiles and relevant employers through bounded retrieval. Test destination restrictions, redirects, unavailable sources and imported instructions that attempt to expand scope.
- [x] 4.4 Store original CVs and supported materials under generated local IDs. Validate size, format and safe extraction. Test unreadable and hostile files, path isolation and credential-free diagnostics.
- [x] 4.5 Coordinate the initial survey, explained priorities, progress, plain-language steering and stop controls. Test navigation during work, a redirected investigation, partial source failure and late results after cancellation or disconnect.
- [x] 4.6 Apply the reserve before every autonomous step. Preserve topic and discoveries on pause or exhaustion. Test explicit Resume research, rechecking limits and sending a direct message while research remains paused.
- [x] 4.7 Record attributable new findings using the same rules across sources. Test independent GitHub grouping, uncertain outcomes, corrected and removed facts appearing in a second source, and deliberate reintroduction by the candidate.
- [x] 4.8 Exclude hidden GitHub repositories from research and active facts. Test hiding work during a request, reopening the workspace and restoring a group.
- [x] 4.9 Include checked source names and links in messages, even with Sources closed. Resolve requests for specific sources against that selection and report failed reads accurately.
- [x] 4.10 Scope requests to checked source mentions, verify retry handling and render inline references to sources in the conversation.
- [x] 4.11 Handle public LinkedIn canonical redirects and offer a document upload with a draft when access fails.
- [x] 4.12 List locally known GitHub projects with links, visibility controls and reviewed deletion. Check stale reviews and preservation of unrelated records.

## Storage settings

- [x] 5.1 Compute consistent local totals and breakdowns for indexed records, profile, interviews, uploads and recoverable cache. Test empty data, multibyte text, shared references and incomplete measurements with temporary files and SQLite.
- [x] 5.2 Build the accessible overview and in-place Manage view. Verify the persistent header, selected segment, accent shades, row focus, All storage, breadcrumb, Other and complete search with hundreds of items.
- [x] 5.3 Add reviewed individual and bulk interview deletion. Invalidate active work before removal. Test dismissal, delayed writes and retention of established facts, other conversations and originals.
- [x] 5.4 Separate original record management from confirmed cleanup of rebuildable files. Test no eligible cache, partial failure, recount and retry. Preserve retained postings, read state, refresh history and source documents.
- [x] 5.5 Keep scroll gutters stable, delay first segment hover, switch active previews immediately and use direction-aware motion when changing scope.

## Delivery and verification

- [x] 6.1 Exercise a complete fixture-backed workflow from an empty profile through research, a manual correction, pause, restart, resume and interview deletion. Verify the corrected profile remains usable offline without contacting live accounts.
- [x] 6.2 Check the shell, Settings and interview controls with React Testing Library for keyboard navigation, focus restoration, narrow layouts and reduced motion. Verify existing appearance and refresh settings still work.
- [x] 6.3 Test fresh and populated temporary workspaces through the explicit migration and rollback plan. Document setup, provider prerequisites, verified retention and recovery in the root README and product guide. Update the roadmap and architecture and retire only shipped exploration notes.
- [x] 6.4 Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and strict OpenSpec validation. Check documentation links and record macOS, Linux and Windows results separately.
- [x] 6.5 Replace the Settings popover with a grouped modal. Check keyboard navigation, loading on first selection, unsaved edits, Storage selection, mobile drawer dismissal and focus return.
- [x] 6.6 Add a browser date preference and retain the original date precision through a display and edit round trip.
- [x] 6.7 Keep Profile actions visible, put editing controls beside each value and support nested achievements with safe moves, deletion and upgrade tests.
- [x] 6.8 Reuse the calendar for partial dates, keep Sources collapsed when switching views and distinguish empty results from pending or failed reads.
- [x] 6.9 Show the storage update command inline, support keyboard copying and keep manual selection available when clipboard access fails.
- [x] 6.10 Convert distinct descriptions to nested statements without losing edits. Separate text and date controls, order the menus and move repository exclusions to Settings → Profile.
- [x] 6.11 Check Sources expansion, research activation, shortened addresses, History row sizing, and Storage tooltips for clipped and unclipped labels.
- [x] 6.12 Verify delayed first hover and immediate tooltip switching, the compact source form, external links and the local upload viewer with a mocked launcher.

## Verification on 2026-12-15

| Platform | Result |
| --- | --- |
| macOS 26.7.3 arm64 | Node 26.13.1 and pnpm 10.28.0. Formatting, lint, type checks, 565 tests in 60 files, the Next.js build and strict OpenSpec validation passed. Local documentation links and headings resolved. |
| Linux | Unverified locally. The existing CI matrix includes Ubuntu. |
| Windows | Unverified locally. The existing CI matrix includes Windows Server 2022. |

Migration checks used isolated temporary directories. The CLI applied the migrations twice to a fresh workspace. A populated workspace retained postings, read state, refresh history and settings. The database reader from revision `07664b6` reopened upgraded data, and the current reader still found its profile section afterward.

The [interface review](interface-refinements.md) covers the Profile, interview, source, usage and Storage refinements and the limits of the automated checks.

The interview tests used scripted responses, including an offline CLI fixture through AI SDK Core. Source and usage tests used fixtures. No live accounts, paid inference, browser sessions or existing workspace databases were used. jsdom reported unsupported pseudo-element style queries during the full suite. Browser rendering and live provider behavior were outside that initial pass.

## Sidebar follow-up on 2026-12-16

The [motion review](../../../animation-plans/002-sidebar.md) covers the sidebar trigger, spacing, pointer transition and keyboard behavior. On macOS, 567 tests across 60 files passed, including 18 focused workspace, Settings and initial-render tests. Formatting, lint, type checks, the isolated production build, strict OpenSpec validation and documentation link checks passed. Server markup and compiled CSS were checked without browser playback.

## Settings follow-up on 2026-12-16

The [interface review](interface-refinements.md#verification) records the keyboard, mobile, draft and Storage checks for the grouped Settings dialog. On macOS all 570 tests across 60 files passed, including 33 focused checks. Formatting, lint, type checks, the isolated production build, strict OpenSpec validation and documentation link checks passed. The layout and contrast checks used compiled CSS and theme values. Browser rendering was checked in the follow-up below.

## Browser and local Codex follow-up on 2026-12-16

The [browser checks](interface-refinements.md#browser-verification) covered sidebar alignment, one title per destination, Jobs actions, scroll boundaries, source selection, interview recovery and the Storage breakdown. An isolated workspace with fictional data reproduced the startup diagnostic and verified a successful interview retry through the installed Codex CLI. The original workspace and its interviews were untouched.

On macOS, 579 tests across 61 files passed. Formatting, lint, type checks, the isolated production build, strict OpenSpec validation and documentation link checks passed.

## Loading and scrolling follow-up on 2026-12-16

The [interface checks](interface-refinements.md#loading-and-scroll-boundaries) cover a populated Profile, the full-height interview, adding sources, the Usage reserve and delayed measurements in Settings. All 45 focused tests and all 584 tests across 61 files passed. Formatting, lint, type checks and the production build passed.

## Activity and repository controls on 2026-12-16

The [interface checks](interface-refinements.md#interview-and-settings-follow-up) covered the finished answer with activity collapsed and expanded, resizing with Settings open, restoring hidden work, date precision and the Storage transitions. Interview responses were fixtures. The upgrade test preserved transcripts created before duration tracking. All 596 tests in 62 files passed on macOS, along with formatting, lint, type checks, the isolated production build and strict OpenSpec validation.

## Profile editing and recovery on 2026-12-16

All 603 tests in 62 files passed on macOS. Coverage includes upgrading existing profiles, moving nested statements, changing partial dates, switching interview views, clearing searches and copying the migration command with and without clipboard access. The migration ran twice against the same temporary workspace. Formatting, lint, type checks and the isolated production build passed. Interaction tests used jsdom. This pass did not include a browser review.

## Statement tree and interview layout on 2026-12-16

The [layout checks](interface-refinements.md#profile-layout-and-tooltip-follow-up) covered the pinned desktop interview, header alignment, History, compact source fields, scrolling and tooltip timing. The browser used a separate workspace with fictional data. Tests used temporary databases for the statement conversion and a mocked system launcher for uploads. All 613 tests across 63 files passed on macOS, along with formatting, lint, type checks, the isolated production build and strict OpenSpec validation.

## Interview navigation and source selection on 2026-12-16

All 624 tests across 63 files passed, including keyboard navigation, jumps into unloaded pages and virtualized rows, divider dragging and message submission with Sources closed. An offline Codex fixture exercised a LinkedIn request through the AI SDK and verified the model and reasoning arguments on both steps. The installed CLI returned 12 models with a temporary signed-out home. This pass used no live inference, LinkedIn account or browser session. Formatting, lint, type checks, the isolated production build and strict OpenSpec validation passed.

## Model controls and source mentions on 2026-12-16

All 642 tests across 65 files passed. The interview tests cover the reasoning slider with a pointer and keyboard, a delayed model catalog, model visibility, source filtering and selection, and a LinkedIn upload that waits for the candidate to send the draft. Repository tests cover stale deletion reviews and unrelated records. Public profile responses were fixtures. This pass used no live LinkedIn account, model inference or browser session. Formatting, lint, type checks, strict OpenSpec validation and an isolated production build passed.
