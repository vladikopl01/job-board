## Why

Chainlink Labs publishes openings on its Ashby-hosted board while Ashby's public posting API returns HTTP 404 for the same board. The indexer needs a way to read those public postings.

## What Changes

- Try the public Ashby posting API first and use the hosted Ashby board when the API returns HTTP 404.
- Index the complete public listing and its posting details with the existing Ashby posting identities and refresh limits.

## Capabilities

### Modified Capabilities

- `job-indexing` gains a hosted source for Ashby boards whose public API returns HTTP 404.

## Impact

The change is in the server-side job-board adapter and its tests. It uses the existing HTTP transport, HTML parser, and reconciliation flow.
