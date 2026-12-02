## ADDED Requirements

### Requirement: Searchable option lists and disabled filter editors

For fields with predefined options, the application SHALL offer searchable value selection. Is and Is not SHALL accept one option. Is any of and Is none of SHALL accept a list of options and apply that condition before totals and pagination. Option arrays SHALL survive URL restoration, including lists saved with the previous equality operators. A paused rule SHALL keep its values and show disabled field, operator, and value editors. Users SHALL still be able to enable, remove, or reorder it. Add filter and Add sort SHALL use the primary action style, and the reset actions SHALL be labeled Reset filters and Reset sort.

#### Scenario: Search and select options in one condition

- **WHEN** a user chooses Is any of or Is none of for a field with predefined options
- **THEN** the user can search by option label and toggle multiple matches without reopening the picker
- **AND** revisiting the URL restores the options and the inclusion or exclusion condition

#### Scenario: Pause a filter

- **WHEN** a user disables a filter
- **THEN** its field, operator, and value receive disabled styling and cannot be edited
- **AND** the enable, remove, and drag controls remain operable
- **AND** enabling the filter restores its saved condition
