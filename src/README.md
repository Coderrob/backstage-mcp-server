# Source map

All production code for the server. Read this page to find the right folder, then read that folder's README before opening files.

## Where to look

| You want to change                                      | Go to                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A tool's name, input, or behavior                       | [`backstage/tools/`](backstage/tools/README.md)                                       |
| How requests reach Backstage, or how they are cancelled | [`backstage/api/`](backstage/api/README.md)                                           |
| How the token is read or checked                        | [`backstage/auth/`](backstage/auth/README.md)                                         |
| Input schemas shared by tools                           | [`shared/schema.ts`](shared/README.md)                                                |
| Names, timeouts, or environment variables               | [`shared/constants/`](shared/constants/README.md)                                     |
| How much a lookup may read                              | [`backstage/tools/catalog-lookups.ts`](backstage/tools/README.md#policies)            |
| Interfaces and type aliases                             | [`types/`](types/README.md)                                                           |
| Generic MCP behavior such as caching or timeouts        | [`@coderrob/mcp-kernel`](https://github.com/Coderrob/mcp-kernel), not this repository |

## Files in this folder

| File                   | Role                                                                                   |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `cli.ts`               | Command entrypoint. Starts the stdio server, handles signals, reports start failures   |
| `server.ts`            | Puts the application together: settings, Catalog client, plugin, middleware, transport |
| `index.ts`             | Public library exports. Importing it must not start anything                           |
| `generate-manifest.ts` | Writes `tools-manifest.json` from the tool definitions                                 |

## Path of one tool call

```text
cli.ts -> server.ts -> kernel (validate, rate limit, cache, timeout)
       -> backstage/tools/<name>.tool.ts -> backstage/api -> official CatalogClient -> Backstage
```

## Rules

- `shared/` must not import from `backstage/`. No check enforces this, so watch for it in review.
- Files in this folder only connect the parts. Put reusable logic in a subfolder. No other root modules are allowed.
- Every module that has behavior needs a `<module>.test.ts` beside it, with at least 95% coverage per file.
- Nothing may write to stdout, which carries MCP messages. Log through the injected logger, which uses stderr.

`corepack yarn architecture:check` enforces which modules belong here and that each has a test. See the [architecture overview](../docs/architecture/overview.md) for the full picture.
