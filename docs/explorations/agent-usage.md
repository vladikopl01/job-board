# Agent usage and limits

See [Agent usage](../settings.md#agent-usage) for the implemented controls. The proposed [application modes](applications.md#application-modes) would share the same account allowance and usage view.

## Provider support

The [Codex app server](https://learn.chatgpt.com/docs/app-server#6-rate-limits-chatgpt) exposes `account/rateLimits/read` and `account/rateLimits/updated`. A [reported window](https://github.com/openai/codex/blob/f03392deb3fbe16306b951378896e81e5c55b6e4/codex-rs/app-server-protocol/schema/typescript/v2/RateLimitWindow.ts#L5) can omit its duration or reset time. [Usage varies by task](https://learn.chatgpt.com/docs/pricing#included-usage).

The [local provider](../../packages/ai-codex/README.md#data-and-limits) reads account limits independently of generation. The [TypeScript SDK’s completed turn](https://github.com/openai/codex/blob/f03392deb3fbe16306b951378896e81e5c55b6e4/sdk/typescript/src/events.ts#L20-L38) reports token counts, which cannot establish the remaining subscription allowance.
