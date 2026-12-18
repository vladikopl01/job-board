## Why

Job titles and dates rarely explain which decisions a candidate made, what changed or who benefited. Before the app can tailor an application to an opening, the candidate needs one reliable place to capture that experience, correct it and revisit it over time.

## What Changes

- Add an optional **Profile** destination. Let candidates build one editable timeline across fields, employers, projects and independent contributions. Keep the existing Inbox, Jobs and employer **Apply** link usable without onboarding or AI.
- Offer **Add context** on a statement or section and **Interview** for broader work. An explicitly started interview asks one focused question at a time, saves facts progressively, follows live corrections and lets the candidate decide when to finish.
- Research sources the candidate supplies or authorizes. Explore meaningful GitHub work through the local CLI, including accessible private repositories. Keep other identities separate. Distinguish attributable work from suggestions.
- Keep interviews locally for rereading and resuming. Use the maintained profile as the source of candidate facts for future applications. Deleting a conversation leaves the profile intact.
- Group General, Agent usage and Storage in one Settings dialog with section navigation on the left and across the top on narrow screens.
- Share **Usage** across agent surfaces and Settings. Offer an optional reserve that can pause background research. Provide **Settings → Storage** for inspecting local data and managing interview history separately from recoverable cache.

## Capabilities

### New Capabilities

- `candidate-profile` covers the editable profile, manual corrections, per-statement Undo and the information available to future applications.
- `profile-interviews` covers opt-in conversations, live profile changes, local history and recovery.
- `profile-research` covers authorized sources, background progress, steering, attribution and rediscovery.
- `agent-usage` covers shared account limits, the optional reserve and explicit recovery.
- `workspace-storage` covers local usage, category details and selective cleanup.

### Modified Capabilities

- `workspace-appearance` moves the sidebar Settings controls into a grouped dialog and preserves theme persistence and keyboard access.
- `workspace-navigation` adds Profile to the existing desktop and narrow-screen navigation. Dashboard stays the landing page.

## Impact

This proposal extends the [profile workspace](../../roadmap.md#profile-workspace) from reusable fields to conversational onboarding. Implementation will touch the web shell, Settings, feature routes, local task coordination and additive SQLite migrations. The optional agent path needs the [planned local Codex provider](../../architecture.md#optional-local-codex-integration), a separate account usage read and source access tools. Manual workflows remain independent.

The design draws on [Profile](../../../docs/explorations/profile.md), [agent usage](../../../docs/explorations/agent-usage.md) and [Storage](../../../docs/explorations/storage.md). [Application preparation and submission](../../../docs/explorations/applications.md), job classification and scheduled profile scans are outside this change. This is a plan for review. It does not ship features, run migrations or contact any account.
