# Job board

Track Ashby and Lever job boards on your computer. Review new openings in Inbox, search current and historical postings, and open the employer's application form. The workspace runs locally with SQLite and works without an AI account.

## Product guide

Start with the [workspace guide](docs/README.md) for a first visit, Dashboard, settings and where the app saves your data.

- [Company boards](docs/boards.md) covers supported URLs, adding and changing sources, archive, restore and permanent deletion.
- [Refreshes and posting history](docs/refreshes.md) explains when boards update, what the counts mean and how to recover from a failed refresh.
- [Inbox and Jobs](docs/jobs.md) covers the reader, individual and bulk read actions, retained postings and Apply.
- [Search, filters and tables](docs/discovery.md) explains geography, departments, sorting, layouts, column controls and keyboard shortcuts.
- [Profile and interviews](docs/profile.md) explains local editing, optional research and resuming a topic.
- [Settings](docs/settings.md) covers appearance, refresh timing, the optional usage reserve and selective cleanup.

See [design explorations](docs/README.md#design-explorations) for proposed application workflows.

## Run locally

Install Node.js **26 or newer**. The `.nvmrc` file selects the Node.js 26 release line for nvm users. With Node.js active, install pnpm **10.28.0** if needed.

```sh
npm install --global pnpm@10.28.0
```

Clone this repository with Git and open a terminal in its root. The following commands are the same on macOS, Linux, and Windows:

```sh
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Development and production-style local start bind to loopback by default. No agent, credentials, or external database is required.

For a production-style local run, stop the development server, then run:

```sh
pnpm build
pnpm start
```

## Optional Codex and GitHub setup

Manual Profile editing, browsing jobs and opening employer forms work without either CLI. For [interviews](docs/profile.md#start-an-optional-interview), install and sign in to Codex on the machine running Next.js. Make `codex` available on PATH or set `JOB_BOARD_CODEX_PATH` to an absolute executable path before starting the server. Use the native executable on Windows. Set `JOB_BOARD_CODEX_MODEL` to choose a default model for the app. Otherwise the provider uses the CLI default and skips user configuration. The [interview controls](docs/profile.md#start-an-optional-interview) can override the model and reasoning level for the current visit.

The [provider notes](packages/ai-codex/README.md) describe the CLI controls checked with Codex 0.177.3, the separate account limit read and the limits of fixture testing. Local CLI execution can use remote inference and consume your account allowance. Ephemeral runs skip Codex session rollouts. Deleting a local interview leaves provider records and CLI diagnostics outside the app’s control.

To research GitHub contributions, install GitHub CLI and sign in to GitHub.com with `gh auth login`. Check access with `gh auth status`. The app uses read-only queries for the sources you choose. Other supported sources work without GitHub CLI. If setup changes, restart the server and use **Retry** or **Resume research** in the interview.

## Workspace

| Path                  | Responsibility                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `apps/web`            | Next.js 16 App Router, React 19, Tailwind CSS 4, ui-sdk, and local server composition.            |
| `packages/db`         | SQLite/better-sqlite3 connection, Drizzle schema, migration tooling, and isolated database tests. |
| `packages/job-boards` | Browser-safe board identification and posting contracts; server-side Ashby/Lever feed adapters.   |
| `packages/ai-codex`   | Server-only AI SDK provider for local Codex execution and account usage.                          |
| `docs`                | Current product guide and ongoing design explorations.                                            |
| `openspec`            | Agreed stack, architecture, roadmap, and feature changes.                                         |

The app consumes `@job-board/db` through workspace exports. Packages expose TypeScript source without a separate package build. Database code in the app goes through `src/server/database.ts`, whose server-only guard keeps it out of client components. The connection is lazy; importing modules, generating types, and building the app do not create a database.

Turbopack builds the app. Vite serves Vitest's test transformations. TanStack Query handles the local API and task status, TanStack Form handles board and profile forms, and shared Zod schemas validate their boundaries. nuqs stores layouts, availability, search, compound property filters, sorting, pagination and reader selection in the URL. TanStack Table, TanStack Virtual, dnd-kit and local ui-sdk components power the collections. AI SDK Core handles interview requests. PDF.js extracts uploaded text in a restricted child process.

The local write API accepts JSON from the same loopback origin (`127.0.0.1`, `localhost`, or IPv6 loopback). Run the app locally using the commands above.

## Local data and migrations

The default file is `<repository-root>/.data/job-board.sqlite`. SQLite uses foreign keys, WAL journaling, and a five-second busy timeout. Local data, SQLite sidecars, private environment files, and build output are gitignored.

To choose another directory, set **`JOB_BOARD_DATA_DIR` in the process environment** before running both the app and database commands. Absolute paths are preserved; relative paths resolve against the repository root, including paths containing spaces. An app-only Next `.env` file does not configure the database CLI. Empty or unusable overrides fail instead of silently selecting another file.

Run commands from the repository root or a workspace directory so the shared resolver can find `pnpm-workspace.yaml`. The data directory must be writable and support SQLite's local file locking.

Run `pnpm db:migrate` before using the app and after schema upgrades. It applies the checked-in migrations, preserving existing data. An unmigrated database produces a setup error with this command instead of an empty tracking list. Feature changes define their tables in `packages/db/src/schema.ts`, then generate and review migrations:

```sh
pnpm db:generate
pnpm db:migrate
```

Commit the generated SQL and metadata in `packages/db/drizzle`. Do not edit applied migrations: setup checks their history and hashes. Schema migrations run only through the explicit command; requests and builds do not apply them. Setup does not reset or replace an existing database on failure. Restore missing migration source and resolve the reported error before retrying.

The indexing, unread-state and refresh-settings migrations are additive. Upgrading from a version that did not track visits starts existing postings unread. Restart the local server after upgrading so it loads the current discovery functions.

The Profile migration adds local tables with an empty profile, no connections, no pending interviews and the research reserve off. The data root also holds original uploads in `uploads/` and extracted PDF text in `cache/pdf-text/`. Keep the whole directory private. To back up manually, stop the server and copy the entire data directory, including SQLite sidecars and uploads.

For a runtime rollback, stop active work and the server. Use a prior compatible build with the upgraded data directory. The old board tables remain readable. Leave the new tables and uploads intact. Older migration tooling rejects an unfamiliar ledger. If you need a pre-upgrade copy, preserve the newer workspace separately before restoring it.

`packages/db/test/fixtures` contains a separate generated schema and migrations for tests. They are never applied to the application database. To regenerate the fixture after intentionally changing its schema, run `pnpm --filter @job-board/db exec drizzle-kit generate --config test/fixtures/drizzle.config.ts` and review the result.

## UI components

Interactive components in `apps/web/src/components/ui` compose the installed [ui-sdk React primitives](https://ui-sdk.dev/docs/react/components). Application components own the product behavior and share the app's Tailwind variants and semantic tokens. The ui-sdk skill and the package's versioned docs are listed in [AGENTS.md](AGENTS.md).

PostCSS loads Tailwind from `src/app/globals.css`. Shared components use the [Base Mira reference](DESIGN.md) and the app's light and dark tokens. ui-sdk supplies the behavior layer. Motion animates popups and respects the system's reduced-motion preference. React interaction tests cover forms, modal behavior, and keyboard actions.

## Quality checks

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Use `pnpm format` to write Oxfmt formatting changes. The other diagnostic commands leave source unchanged. `typecheck` generates Next route types before running `tsc --noEmit`, so it works on a clean checkout. `test` runs once and exits.

Oxlint explicitly enables supported TypeScript, React, Next.js, accessibility, and Vitest checks. It uses the configured native rules, without ESLint compatibility or additional type-aware lint plugins. Type checking remains a separate command; linting and DOM tests do not provide visual accessibility verification.

The lint configuration has no file-scoped rule exemptions. Shared components preserve the app's labels and semantics: spinners are decorative alongside application status text, current breadcrumbs use `aria-current` on static text, labels explicitly forward their association and children, and input adornments remain static around real inputs and buttons. Related controls use native fieldsets. The mobile hook uses React's external-store subscription to a media query with a stable server snapshot, avoiding an effect that copies viewport state.

Tests use real native SQLite connections in unique temporary directories, close handles before cleanup, and exercise fresh setup, upgrades from the board schema, source/current-reference uniqueness, atomic reconciliation, posting incarnations, archival, queue ownership, interruption, cooldowns, migration history, paths, foreign keys, and bounded contention. Provider tests use controlled feed fixtures without network access, including pagination and transport failures. Route tests use isolated persistence, and React Testing Library interaction tests mock the local HTTP boundary. Root commands include every workspace. Tests do not need job feeds, an agent, or the user's database.

Tests also exercise corrected interview turns, source scope, usage limits, restart recovery, deletion and cache cleanup. They use isolated SQLite workspaces, scripted Codex processes and controlled GitHub and website responses.

[GitHub Actions](.github/workflows/ci.yml) repeats installation, quality checks, native database tests/setup, and the production build on macOS, Linux, and Windows. Cross-platform support is confirmed only when the matrix passes; creating the workflow does not execute it.

## Native SQLite installation

Use the pinned Node and pnpm versions before installing. The repository allows install scripts only for better-sqlite3, esbuild, and sharp. Do not enable all dependency scripts globally.

better-sqlite3 uses a prebuilt binary where available and otherwise builds locally. A source build needs Python and a C++ toolchain: Xcode Command Line Tools on macOS, compiler/make tools on Linux, or Visual Studio **2022** Build Tools with C++ support on Windows. The pinned pnpm bundles node-gyp 11.5, which cannot detect Visual Studio 2026; Windows CI therefore uses `windows-2022`. See [node-gyp's platform prerequisites](https://github.com/nodejs/node-gyp#installation) and [version history](https://github.com/nodejs/node-gyp/blob/main/CHANGELOG.md).

After changing Node versions, reinstall/rebuild the native dependency with the selected runtime (`pnpm rebuild better-sqlite3`). Cache permission errors concern the package manager/native build cache; choose a writable cache or fix its permissions, rather than changing the application's data path or deleting its database.

## Planning

The [product guide](docs/README.md) describes the current app. Keep it up to date using the [documentation instructions](AGENTS.md#product-documentation). The [changelog](CHANGELOG.md) covers release history.

Use the [technology stack](openspec/tech-stack.md), [architecture](openspec/architecture.md) and [roadmap](openspec/roadmap.md) for technical decisions and planned work. [OpenSpec requirements](openspec/specs/) and [focused changes](openspec/changes/) describe behavior and implementation scope. [Archived changes](openspec/changes/archive/) preserve earlier decisions.
