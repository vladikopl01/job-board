## Context

The app imports local components from `apps/web/src/components/ui`. Some are styled markup, some wrap Base UI or third-party primitives, and the collection layer owns its sorting, filtering, virtualization, and drag behavior. Both ui-sdk packages and Tailwind's layered `web.css` import are already installed.

## Goals

- Preserve the current app's appearance, keyboard interactions, and focus across overlays, table controls, and the responsive shell.
- Preserve the sidebar cookie, theme preference, reader URL state, and saved table layouts.
- Use the installed ui-sdk entry points for interactive behavior and keep surface-specific behavior close to its callers.

## Decisions

- Compose ui-sdk parts behind the local components where the app's public props remain useful. Update callers where the SDK's state or composition model differs. Keep the existing Tailwind tokens and variants as the visual contract.
- Use the SDK's Menu for both action and context menus, the SDK's popups for overlays, and Calendar and Combobox for searchable and date filters. Check DOM order, focus return, dismissal, and theming where native top-layer overlays meet nested controls.
- Use native markup for presentational components. Keep collection state in TanStack Table, virtualization in TanStack Virtual, and drag reorder in dnd-kit.
- Run three implementation workstreams in the shared checkout. The coordinator owns integration and changes shared files after the workstreams converge.

## File Ownership

| Workstream | Owned paths |
| --- | --- |
| Shared controls | `components/ui/{action-bar,alert,badge,breadcrumb,button,checkbox,direction,empty,field,input,input-group,label,native-select,pagination,selectable-card,separator,skeleton,slider,spinner,tabs,textarea,toggle,toggle-group}.tsx` |
| Overlays and menus | `components/ui/{context-menu,dialog,dropdown-menu,popover,select,sheet,tooltip}.tsx`, `features/boards/` UI and its tests, and `features/jobs/job-details-client.tsx` |
| Collections | `components/ui/{calendar,command,faceted,sortable,table,table-column-controls}.tsx`, `components/{collection,data-table}/` and their tests |
| Integration | Sidebar, shell, reader, shared CSS and test setup, package/configuration files, OpenSpec and repository documents, and other call sites |

Paths in the table are relative to `apps/web/src` unless they identify shared project files. Workstreams coordinate changes to public wrappers before updating cross-workstream callers.

## Verification

Run the existing interaction tests to cover dialog and reader focus, theme switching and sidebar persistence, column menus and keyboard drag, searchable rule selection, and form validation. Run formatting, lint, typechecking, the full test suite, and the local production build with an isolated data directory. Verify the dependency graph and imports after removing the superseded primitives.
