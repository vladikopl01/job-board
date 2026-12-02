## Design

Mark the rule and use the installed controls' disabled state for the field, operator, and value. Keep the join control on an enabled row and leave rule actions available.

The existing searchable option picker switches to multiple selection for the any-of and none-of operators. When the operator changes, carry over the selected option or the first selected option if the new operator accepts one. Single-value rules keep a single picker. Reuse the existing option-list bound.

Store the existing list operator keys in the collection query. Normalize older equality rules with option arrays on read. Boards use local list matching, and Jobs apply bound values to scalar and discovery predicates before counting and paginating. No database migration is required.

## Verification

Exercise paused rule controls, keyboard search and selection, saved URLs, inclusion and exclusion, and filtering before pagination using temporary SQLite fixtures.
