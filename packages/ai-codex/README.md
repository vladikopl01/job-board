# Local Codex provider

The server uses AI SDK Core 7.1.5 with the `LanguageModelV4` contract from `@ai-sdk/provider` 4.0.40. The app supplies text, optional system instructions, an optional output schema and an abort signal. Callers set `maxRetries: 0` so retrying an interrupted generation remains an explicit choice.

## Execution choice

The [official TypeScript SDK runner at 0.177.3](https://github.com/openai/codex/blob/rust-v0.177.3/sdk/typescript/src/exec.ts) supports choosing a binary, environment, working directory, schema and abort signal. Its command builder lacks the CLI switches `--ephemeral`, `--ignore-user-config` and `--ignore-rules`. The provider invokes [non-interactive Codex](https://learn.chatgpt.com/docs/non-interactive-mode) directly to control these settings.

Install Codex on the local server and sign in through the CLI. The app uses `codex` on PATH or the absolute executable path in `JOB_BOARD_CODEX_PATH`. On Windows use the native executable. Set `JOB_BOARD_CODEX_MODEL` to select an available model. Otherwise Codex chooses its default with user configuration skipped. Both generation and account checks use the same binary and Codex home. The app leaves authentication to Codex and excludes API key environment variables from child processes.

## Data and limits

Each generation uses a temporary working directory. System instructions and schema go into private files, candidate text goes through standard input. The [permission profile](https://learn.chatgpt.com/docs/permissions) limits tool reads to the task directory and disables tool network access. The provider also disables shell execution, web search, hooks, plugins, apps, host skill discovery and project instructions. It rejects unexpected tool events. A completed answer arrives as a single chunk. The deadline is two minutes.

Local execution can still send inputs to OpenAI. Temporary files are removed when the process closes. Ephemeral execution skips session rollouts. Deleting an interview covers the app’s records only. Codex diagnostics and provider-side retention are separate.

[Account usage](https://learn.chatgpt.com/docs/app-server#6-rate-limits-chatgpt) comes from an isolated stdio connection. It reads the ChatGPT identity before and after the main Codex limit snapshot and never starts a turn. A changed identity, expired snapshot or unsupported account makes usage unavailable. The app receives percentages and reset times only when reported. Generation token counts are separate.

## Verification

Codex CLI 0.177.3 was checked offline with a temporary home using command help, `app-server generate-ts` and strict configuration validation via `app-server --print-startup-config`. The focused tests run AI SDK Core against a local process fixture covering structured output, cancellation, process cleanup, partial replies, identity changes and missing limits. The CLI can report a startup warning as an `item.completed` event of type `error`. The provider ignores that diagnostic and still requires a completed turn and a valid reply. A failed turn or top-level error stops the request.

A separate browser check used an isolated workspace and the signed-in local Codex CLI 0.177.3. Retrying a fictional message saved one profile statement and returned a follow-up question. This check covered the interview path only. It did not send a CV or run repository research.
