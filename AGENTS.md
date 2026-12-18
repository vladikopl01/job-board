# Product documentation

- Start with the [product guide](docs/README.md) and read the pages relevant to the change. Check actual behavior against the code and focused tests.
- For features, fixes, removals and changed defaults, update the affected guide pages in the same change. Cover what users do, what changes or persists, and how to recover from failures. If a fix restores the documented behavior, verify that the existing wording still holds.
- Keep each workflow in one place. Link new pages from the guide, repair links when moving content and check local links and headings before finishing. Keep installation and development instructions in the [root README](README.md).
- Keep ongoing feature discussions in [design explorations](docs/README.md#design-explorations). Separate user decisions, proposals and open questions. Reconcile decisions as they change. When behavior ships, document it in the guide and retire the corresponding exploration notes or link to the shipped page.
- Keep [OpenSpec](openspec/) for the roadmap, architecture, requirements and focused changes. Link related explorations and flag differences from the existing plan. An exploration alone does not authorize implementation.

# UI SDK

- Before using ui-sdk, follow the `ui-sdk` skill if it is installed and read `apps/web/node_modules/@ui-sdk/react/docs/llms.txt`.
- To build a new ui-sdk component, also search `apps/web/node_modules/@ui-sdk/react/docs/core.md` by heading and read `rendering.md` in the same directory.
- Match the project's shadcn/ui Base Mira visuals exactly when creating or changing ui-sdk design primitives. Follow the reference and porting workflow in [DESIGN.md](DESIGN.md).
- Compose the installed ui-sdk primitives with the workspace's Tailwind variants and semantic theme tokens. Keep product behavior outside `src/components/ui` where possible.
