# 002 — Keep the sidebar icons in place

**Status** Implemented · **Base** `07664b6` · **Severity** Medium · **Category** Spatial consistency · **Scope** Workspace shell, sidebar, navigation and tests

## Problem

The desktop header disappears, every row changes height and the content gains a left margin. The last icon moves farther than the first. The opening and closing control also travels with the page header.

| Location before the change                       | Existing code                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `apps/web/src/components/app-shell.tsx:37`       | `<SidebarTrigger size="icon" />`                                                           |
| `apps/web/src/components/ui/sidebar.tsx:219`     | `p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]` |
| `apps/web/src/components/ui/sidebar.tsx:268`     | `md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2`                            |
| `apps/web/src/components/ui/sidebar.tsx:289`     | `h-14 shrink-0 justify-center px-4 group-data-[collapsible=icon]:hidden`                   |
| `apps/web/src/components/ui/sidebar.tsx:333`     | `group-data-[collapsible=icon]:pt-3`                                                       |
| `apps/web/src/components/ui/sidebar.tsx:375,390` | `group-data-[collapsible=icon]:size-8` and `className: "h-10"`                             |

## Target

| #   | Location                                                 | Today                                  | Purpose             | Frequency                 | Suggested motion                                                                                                                                                                             |
| --- | -------------------------------------------------------- | -------------------------------------- | ------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `apps/web/src/components/ui/sidebar.tsx:200–230,265–273` | The workspace snaps between two widths | Spatial consistency | Occasional pointer toggle | Reveal the sidebar with `clip-path` as the workspace moves by the expanded width minus the rail. Use CSS transitions, 200ms opening and 180ms closing with `cubic-bezier(0.23, 1, 0.32, 1)`. |

The toggle follows the workspace edge while the navigation icons stay in place. Reject row staggering and active-link travel because navigation is frequent. Skip shortcut animation because keyboard input must be immediate. Keep the unread number static for legibility. The existing mobile Sheet already handles its entrance. There is no drag or staged first-run interaction here.

The layout uses [Nil’s shared measurements](https://x.com/Nil_phy_dreamer/status/2127803589351641236), [Michael Filipiuk’s alignment of headings to the icon edge](https://x.com/MichaelFilipiuk/status/2126661907407151548) and [Kevin’s stationary icons](https://x.com/keviduk/status/2116168166673924226). At the default root size, the 64px rail centers a 32px target between two 16px gutters. The icon starts at 24px, the label at 48px. The toggle and breadcrumb share a center 36px from the top of the window.

## Repo conventions

Keep the inset composition and Base Mira tokens from `apps/web/src/components/ui/sidebar.tsx`. Use the curve in `apps/web/src/components/refreshed-text.tsx:32` and the 200ms panel budget in `apps/web/src/components/ui/popup-motion.tsx:83`. The app uses Tailwind, React and ui-sdk. Use CSS transitions for the desktop states so rapid clicks reverse in place. The Sheet retains its Motion behavior.

## Timeline

Paths are relative to `apps/web/src/components`. The desktop pointer interaction starts all parts together.

| Element                                                         | Role       | Starts | Duration            | Motion                                                   | Relationship                                 |
| --------------------------------------------------------------- | ---------- | ------ | ------------------- | -------------------------------------------------------- | -------------------------------------------- |
| Workspace edge, `ui/sidebar.tsx:265`                            | Lead       | 0ms    | 200ms in, 180ms out | Translate horizontally between the rail and full width   | Carries the header, scroller and footer      |
| Sidebar and selection, `ui/sidebar.tsx:213,375`                 | Support    | 0ms    | Same                | Clip the trailing edge                                   | Tracks the workspace edge with equal gutters |
| Brand and labels, `app-sidebar.tsx:47,64,80`, `app-nav.tsx:56`  | Support    | 0ms    | 120ms               | Opacity 0 to 1, reversed on close                        | Revealed together inside the clip            |
| Unread count, `app-nav.tsx:58`                                  | Decoration | 0ms    | Same as labels      | Fade in place                                            | Stays at the trailing edge                   |
| Sidebar toggle, `app-sidebar.tsx`                               | Support    | 0ms    | Same as workspace   | Translate between the brand’s trailing edge and the rail | Ends above Dashboard                         |
| Navigation and Settings icons, `app-sidebar.tsx`, `app-nav.tsx` | Static     | —      | —                   | Fixed centers                                            | Targets stay available throughout            |

## Steps

1. In `apps/web/src/components/app-sidebar.tsx`, place the **Job board** link at the start of the row and its toggle at the end. In `app-shell.tsx`, retain the opener for the narrow drawer only.
2. In `apps/web/src/components/ui/sidebar.tsx`, share the 2rem desktop target, 1rem gutters, 1rem icons and 0.25rem row gap. Keep the 3.5rem header aligned with the workspace header. Keep the collapsed targets square and the navigation scrollable.
3. Use a single distance derived from the two widths. Commit the new content width once. Transition only the reveal, translation and label opacity. Keep collapsed labels out of the tab order while preserving link names. Under `prefers-reduced-motion: reduce` use the label fade alone. Skip motion on initial render, shortcut and keyboard activation.
4. Cover reversal, keyboard focus, shortcut behavior, cookie restoration and mobile dismissal in the existing workspace tests.

## Boundaries

Preserve the theme, active and unread colors, destinations, Settings behavior, data and mobile drawer lifecycle. No dependency, animation loop, per-frame measurement or deferred input.

## Verification

Run `pnpm exec vitest run apps/web/src/components/workspace.test.tsx apps/web/src/components/settings-dialog.test.tsx apps/web/src/app/layout.test.tsx`, `pnpm lint`, `pnpm typecheck` and an isolated `pnpm build`. Check the generated CSS for the correct endpoints and motion gates.

For a visual check, scrub the pointer toggle at 10% speed. Reverse it halfway through. Look for an icon moving vertically, clipped focus rings, a loose corner on the selection, a gap at the workspace edge or a flash of the unread count. Check reduced motion and keyboard toggles independently. At 320px the drawer must still open and restore focus.

## Review

| Before                                                                               | After                                                                                                                              | Why                                                                                                                |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| The desktop trigger moved with the page header and collapsing removed the brand row. | `app-sidebar.tsx` places the trigger after the brand and restores focus to it if the brand is hidden.                              | The collapsed toggle aligns with Dashboard and keyboard focus stays visible.                                       |
| Extra left space and changing row heights moved the icons.                           | `ui/sidebar.tsx:311,407–418,451` and `ui/sidebar.module.css:3–42` use the same icon centers and row height in both desktop states. | The selection shrinks toward the icon. The actual button becomes square immediately so its tooltip stays anchored. |
| The workspace changed width instantly for every input.                               | `ui/sidebar.module.css:45–80` pairs the workspace translation with the sidebar and row clips on a pointer toggle.                  | Reversing the transition starts from the current position. The collection lays out at its new width once.          |
| CSS and JavaScript used different units for the mobile breakpoint.                   | `../hooks/use-mobile.ts:3–4` uses the complement of the 48rem desktop query.                                                       | Fractional widths and larger default font sizes cannot hide both triggers.                                         |

### Verdict

**Performance and timing.** The transform and clips share one curve. Labels fade together. There is no width transition, per-frame JavaScript or delayed action. Right-aligned content can reflow once when the available width changes.

**Accessibility.** The keyboard changes state immediately. Reduced motion keeps the label fade. The existing mobile Sheet handles dismissal and focus restoration. The [workspace tests](../apps/web/src/components/workspace.test.tsx) cover pointer reversal, keyboard focus, tooltip names, the drawer and switching screen sizes.

**Browser checks.** The 32px desktop toggle moved from x = 208px to x = 16px and aligned with the Dashboard and Settings buttons when collapsed. The drawer also opened at 320px. Frame timing, slow-motion reversal, 200% zoom, the RTL mirror and touch hardware remain unverified.

**Approve** for the inspected source, server markup, compiled CSS, browser layouts and automated interactions.
