# Catalog tools

One file per MCP tool, named `<tool_name>.tool.ts`, with a test beside it. This page is the map. [`AGENTS.md`](AGENTS.md) holds the rules you must follow.

## Shared files

| File                 | Role                                                                         |
| -------------------- | ---------------------------------------------------------------------------- |
| `index.ts`           | The registered tools, in alphabetical order by tool name                     |
| `shared.ts`          | Annotations, policies, result envelope, error mapping, and input conversion  |
| `catalog-lookups.ts` | Reads every page, follows relations, removes duplicates, and enforces limits |

## Direct tools

Each makes one call to the official client.

| Tool                     | Client method         | Kind                                |
| ------------------------ | --------------------- | ----------------------------------- |
| `add_location`           | `addLocation`         | Write                               |
| `get_entities`           | `queryEntities`       | Read                                |
| `get_entities_by_query`  | `queryEntities`       | Read. Older name for `get_entities` |
| `get_entities_by_refs`   | `getEntitiesByRefs`   | Read                                |
| `get_entity_ancestors`   | `getEntityAncestors`  | Read                                |
| `get_entity_by_ref`      | `getEntityByRef`      | Read. Missing item is `NOT_FOUND`   |
| `get_entity_facets`      | `getEntityFacets`     | Read                                |
| `get_location_by_entity` | `getLocationByEntity` | Read. Missing item is `NOT_FOUND`   |
| `get_location_by_ref`    | `getLocationByRef`    | Read. Missing item is `NOT_FOUND`   |
| `refresh_entity`         | `refreshEntity`       | Write                               |
| `remove_entity_by_uid`   | `removeEntityByUid`   | Destructive                         |
| `remove_location_by_id`  | `removeLocationById`  | Destructive                         |
| `validate_entity`        | `validateEntity`      | Read. Never cached                  |

## Lookup tools

All of these read through `queryEntities` with helpers from `catalog-lookups.ts`.

| Helper                      | Tools                                                                                                                                                                                                                                                 |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `queryRelatedEntities`      | `get_apis_by_consumer`, `get_apis_by_provider`, `get_consumers_by_api`, `get_providers_by_api`, `get_dependencies_by_entity`, `get_dependents_by_entity`, `get_entities_by_owner`, `get_owners_by_entity`, `get_groups_by_user`, `get_users_by_group` |
| `collectDescendants`        | `get_child_groups_by_group`, `get_entities_by_domain`, `get_entities_by_system`, `get_subdomains_by_domain`, `get_systems_by_domain`                                                                                                                  |
| `queryEntitiesByAnnotation` | `get_entities_by_annotation`, `get_orphaned_entities`                                                                                                                                                                                                 |
| `searchEntitiesByName`      | `find_entities_by_name`                                                                                                                                                                                                                               |
| `findUsers`                 | `find_users_by_name`                                                                                                                                                                                                                                  |

Relation direction is easy to get wrong. The [lookup recipes](../../../docs/knowledge/lookup-recipes.md) list the exact relation for each tool.

## Policies

| Policy                   | Used by             | Effect                                                                          |
| ------------------------ | ------------------- | ------------------------------------------------------------------------------- |
| `catalogReadPolicy`      | Reads               | 30-second timeout, cached for 2 minutes                                         |
| `catalogWritePolicy`     | Writes and removals | 30-second timeout, 50 calls a minute for each tool, clears cached Catalog reads |
| `catalogOperationPolicy` | `validate_entity`   | 30-second timeout, never cached                                                 |

A lookup fails, rather than returning part of the answer, after 100 requests or 10,000 entities.

## Error mapping

`toCatalogMcpError` in `shared.ts` turns every failure into a stable code: 401 `AUTHENTICATION_REQUIRED`, 403 `INSUFFICIENT_PERMISSIONS`, 409 `CONFLICT`, 429 `RATE_LIMITED`, anything else `UPSTREAM_ERROR`. It also decides what is logged. Do not attach the original error, because it can contain a response body or the token.

## Add or rename a tool

Update these together. The checks fail if one is missed.

1. `BackstageToolName` in [`shared/constants`](../../shared/constants/README.md)
2. The tool file, its test, and `index.ts`
3. The expected names in `src/backstage/backstage.plugin.test.ts` and `scripts/mcp-smoke-constants.mjs`, and the calls in `scripts/smoke-all-tools.mjs`
4. `tools-manifest.json`, with `corepack yarn build && corepack yarn manifest:generate`
5. This page, the root README, and the [integration guide](../../../docs/integrations/backstage-catalog.md) or [lookup recipes](../../../docs/knowledge/lookup-recipes.md)

Follow [Adding a Backstage MCP tool](../../../docs/development/adding-tools.md) for the full steps.

## Check a change

```bash
corepack yarn vitest run src/backstage/tools
corepack yarn test:mcp
corepack yarn manifest:check
```
