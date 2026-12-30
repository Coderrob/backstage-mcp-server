# Backstage integration

Everything that knows about Backstage. It turns the official Catalog client into one kernel plugin with 32 tools.

| Path                        | Role                                                                    |
| --------------------------- | ----------------------------------------------------------------------- |
| `backstage.plugin.ts`       | Groups the tools into one plugin. Keep it free of tool logic            |
| [`tools/`](tools/README.md) | One file per MCP tool, plus shared policies, results, and error mapping |
| [`api/`](api/README.md)     | Adapter around the official `CatalogClient`, and request cancellation   |
| [`auth/`](auth/README.md)   | Reads and checks the bearer token                                       |

## Rules

- Tools reach Backstage only through `context.catalogClient`. They never build URLs or call `fetch`.
- The token is added in one place, the adapter in `api/`. Never pass it to a tool, a result, or a log.
- Use the official client for paths, query format, and status handling. Do not write them again here.

For Backstage behavior, start with the [knowledge base](../../docs/knowledge/README.md) and the [integration guide](../../docs/integrations/backstage-catalog.md).
