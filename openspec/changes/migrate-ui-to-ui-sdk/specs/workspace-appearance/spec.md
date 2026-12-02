## MODIFIED Requirements

### Requirement: Preset appearance consistency
Settings and both application appearances SHALL use the workspace's existing semantic color tokens. The theme preference SHALL apply across routes, and controls SHALL use the matching native browser color scheme.

#### Scenario: Apply the selected appearance

- **WHEN** a user selects Light or Dark in Settings
- **THEN** the application and popup controls use the matching palette
- **AND** native controls use the matching light or dark color scheme
