# UI SDK

- Before using ui-sdk, follow the `ui-sdk` skill if it is installed and read `apps/web/node_modules/@ui-sdk/react/docs/llms.txt`.
- To build a new ui-sdk component, also search `apps/web/node_modules/@ui-sdk/react/docs/core.md` by heading and read `rendering.md` in the same directory.
- Match the project's shadcn/ui Base Mira visuals exactly when creating or changing ui-sdk design primitives. Follow the reference and porting workflow in [DESIGN.md](DESIGN.md).
- Compose the installed ui-sdk primitives with the workspace's Tailwind variants and semantic theme tokens. Keep product behavior outside `src/components/ui` where possible.
