# Constants

| File                   | Role                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `backstage-catalog.ts` | Tool names, environment variables, entity kinds, relations, annotations, limits, and versions |

## Values you may be looking for

| Constant                                                     | Value                                                 |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| `CATALOG_OPERATION_TIMEOUT_MS`                               | 30 seconds                                            |
| `CATALOG_CACHE_TTL_MS`                                       | 2 minutes                                             |
| `CATALOG_RATE_LIMIT_MAXIMUM`, `CATALOG_RATE_LIMIT_WINDOW_MS` | 50 calls in 60 seconds, counted for each writing tool |
| `CATALOG_QUERY_LIMIT_MAXIMUM`                                | 1,000 entities in one page                            |

The limits of the lookup tools are not here. They are in [`catalog-lookups.ts`](../../backstage/tools/README.md#policies).

## Rules

- These are public exports. Renaming or removing one is a breaking change.
- Use the enums for fixed values in tools. Generic inputs must still accept custom kinds, relations, and annotations.
- `BackstageToolName` stays in alphabetical order by value. Tests compare it with the registered tools.
- `BACKSTAGE_MCP_SERVER_VERSION` is the version that clients see. It names the next release, so it can be ahead of `package.json` until then. The release workflow stops if they differ. See [how to release](../../../docs/dependencies/maintenance-and-upgrades.md#release-steps).
