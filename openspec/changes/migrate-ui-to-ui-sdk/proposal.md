## Why

Use the installed ui-sdk for interactive controls across the workspace and remove the parallel shadcn and Base UI stack. Consolidating the primitives also gives the collection filters a path off their custom cmdk focus handling.

## What Changes

- Migrate interactive controls, forms, overlays, navigation, and collection controls to ui-sdk components while preserving the workspace's visual and interaction behavior.
- Keep presentational components as application-owned markup and use the existing TanStack and dnd-kit integrations for table state, virtualization, and reordering.
- Remove the shadcn CLI configuration and stylesheet and the superseded Base UI, cmdk, and react-day-picker dependencies.

## Capabilities

### New Capabilities

### Modified Capabilities

- `local-discovery` makes the existing layout, table, and alignment requirements independent of the replaced UI stack.
- `workspace-appearance` preserves the workspace's semantic theme and native color scheme with the migrated components.

## Impact

The Next.js app's shared components, theme stylesheet, and interaction tests change. The existing routes, query parameters, browser preferences, and local API and persistence contracts define compatibility for the migration.
