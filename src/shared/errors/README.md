# Errors

| File                | Role                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `error-handling.ts` | `ApplicationError` and its types: `AuthenticationError`, `ConfigurationError`, `LookupLimitError` |

These errors come from this server, not from Backstage. Their messages are written to the log as they are, so **a message must never contain a token, a URL, or text from a response**.

Give each class a fixed `name` string. The build shortens class names, so a name taken from the class would be unreadable in logs.

Failures from Backstage are different. `toCatalogMcpError` in [`backstage/tools/shared.ts`](../../backstage/tools/README.md#error-mapping) removes unsafe text from them. MCP error codes belong to the kernel.
