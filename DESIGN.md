# Design

## UI primitives

Use the project's shadcn/ui Base Mira preset (`base-mira`, Neutral, Lucide) as the exact visual reference for ui-sdk primitives in `apps/web/src/components/ui`. Preserve the reference's dimensions, spacing, typography, colors, borders, radii, icons, and transitions in both themes and across variants and interaction states. Use the same shadcn composition when grouping controls. This preserves the app's visuals when primitives move to ui-sdk.

Start with the matching shadcn component and its composition. Commit `7d7e756` contains the project's shadcn primitives and `apps/web/components.json`. If a reference is missing, retrieve it from the matching shadcn registry style or scaffold it with that preset in a scratch directory. Port the visual markup and classes, and map styling selectors to the equivalent ui-sdk parts and state attributes. Keep the styling in the shared primitive.

Load ui-sdk's behavior layer and style each part with the app's Tailwind classes. The optional `@ui-sdk/core/web.css` stylesheet adds its own dimensions, spacing, and colors, which can change the Base Mira visuals.

Use built-in Tailwind utilities for basic styling, including spacing and scrollbar visibility. Use Motion for opening and closing shared primitives, preserving the reference's motion and honoring reduced motion. ui-sdk still manages the popup's focus and lifetime.

<!-- 2026-12-02 — "So the styling is preserved even we are not using the shadcn components directly." -->
