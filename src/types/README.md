# Type contracts

Interfaces and type aliases only. These files have no behavior, so they need no tests.

| File                   | Contracts                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `backstage.ts`         | Catalog API used by tools, application context, server options, and lookup parameters |
| `auth.ts`              | The two token sources: a fixed token or a token file, never both                      |
| `cli.ts`               | Process functions that the command needs, so tests can replace them                   |
| `backstage-testing.ts` | Contracts for test doubles. Not exported from the package                             |
| `index.ts`             | The public type exports                                                               |

## Rules

- Tests may not declare types. Put a contract they need here and import it.
- Derive tool input types from their Zod schemas instead of writing them here.
- Name a method's type and reuse it, as `CatalogQuery` does, instead of `Service['method']`.
- Everything exported from `index.ts` is public. Changing it can break library users.
