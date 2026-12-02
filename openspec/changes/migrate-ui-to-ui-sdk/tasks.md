## Shared controls

- [x] 1.1 Replace Base UI control, field, direction, and toolbar behavior with ui-sdk or native semantics. Preserve component variants, form behavior, and accessible names.
- [x] 1.2 Verify shared control consumers and remove unused legacy primitives.

## Overlays and menus

- [x] 2.1 Migrate dialog, sheet, popover, tooltip, dropdown and context menus, and select. Preserve dismissal, focus, selection, and placement across nested controls.
- [x] 2.2 Verify the Add Board, board edit and confirmation, and posting detail flows against the new overlays.

## Collections

- [x] 3.1 Migrate searchable options and the calendar to ui-sdk, including field selection, single and multiple option selection, and date ranges.
- [x] 3.2 Replace Base UI dependencies in table and drag controls. Preserve persisted layouts, pinning, resizing, virtualization, and pointer and keyboard reorder.
- [x] 3.3 Verify the existing table, filtering, and sorting interactions.

## Integration and verification

- [x] 4.1 Integrate sidebar and reader behavior with the migrated primitives. Preserve responsive navigation, shortcuts, theme, and reader focus continuity.
- [x] 4.2 Keep the existing theme and reduced motion behavior and remove legacy dependencies, CLI configuration, and stylesheet usage. Update the current setup documentation.
- [x] 4.3 Run format, lint, typecheck, tests, and the isolated production build. Check the migration's source and dependency graph.
