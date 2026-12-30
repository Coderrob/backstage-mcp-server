# Validation helpers

| File        | Role                                                      |
| ----------- | --------------------------------------------------------- |
| `guards.ts` | `isNonEmptyString`, used for environment and token values |

Use a guard for values that do not come through a tool, such as environment variables. Validate tool input with a Zod schema in [`schema.ts`](../README.md#schema-rules) instead. Do not use type assertions in place of either.
