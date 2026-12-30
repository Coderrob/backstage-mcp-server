# Shared building blocks

Code used by more than one part of the server. Nothing here may import from `backstage/` or call the network.

| Path                                  | Role                                                       |
| ------------------------------------- | ---------------------------------------------------------- |
| `schema.ts`                           | Zod schemas for tool input and the common success envelope |
| [`constants/`](constants/README.md)   | Fixed names, limits, and settings                          |
| [`errors/`](errors/README.md)         | Errors this server creates itself                          |
| [`validation/`](validation/README.md) | Small type guards                                          |

## Schema rules

- Use `z.strictObject` for tool input. Unknown fields must fail, so that a misspelled `dry_run` cannot turn a trial run into a real change.
- Leave only Catalog filter keys, and the fields of an entity passed to `validate_entity`, open to any name.
- Give every object and property a `.describe()` text. Models read it to choose arguments, and a test checks it.
- Keep entity kinds open. Backstage allows custom kinds.
- A schema change also changes the published tool definition. Run `corepack yarn build`, `corepack yarn manifest:generate`, and review the diff.
