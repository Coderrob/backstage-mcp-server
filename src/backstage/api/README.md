# Catalog API adapter

Connects the tools to Backstage over HTTP.

| File                       | Role                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| `backstage-catalog-api.ts` | Implements `IBackstageCatalogApi` with the official client. Adds the token and the time limit |
| `request-cancellation.ts`  | Middleware that ends open Backstage requests when their MCP call ends                         |

## How cancellation works

The official client has no option for a cancel signal. `requestCancellation()` stores the signal of the current MCP call in an `AsyncLocalStorage`, and the adapter's `fetch` reads it. Tools need no code for this. A request ends when any of these happens first:

1. The MCP call is cancelled, times out, or loses its client.
2. The 30-second limit in `CATALOG_OPERATION_TIMEOUT_MS` passes.

Ending a request does not undo a change that Backstage has already received.

## Rules

- `BACKSTAGE_BASE_URL` can be the backend root or end in `/api/catalog`. `normalizeCatalogBaseUrl` accepts both.
- A token already present on a request wins over the configured one.
- Discovery answers only for the `catalog` plugin.
- To add a client method, extend `IBackstageCatalogApi` in [`src/types`](../../types/README.md) first. Test doubles must then implement it too.

## Check a change

```bash
corepack yarn vitest run src/backstage/api
```
