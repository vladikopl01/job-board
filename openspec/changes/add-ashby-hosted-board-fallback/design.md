## Context

The indexer reconciles a board only after its provider adapter returns a complete snapshot. The feed session already bounds request count, response bytes, time, and posting count.

## Decisions

- Use the exact HTTP status from the Ashby API request to select the fallback. Count the API request and all hosted pages in the same feed session.
- Parse the hosted board's embedded JSON for public posting IDs, then read the corresponding posting pages from the fixed Ashby host. Use the embedded posting details and the matching structured job metadata to retain source fields, including the publication date at the precision Ashby supplies.
- Validate the board slug and posting IDs before reconciliation. Contradictions between the list and details fail the attempt. The existing reconciliation flow uses the same external references across both sources.

## Trade-offs

The hosted snapshot needs one request per posting and depends on Ashby's page format. The existing request limits bound that cost, and invalid page data leaves the last successful index available.
