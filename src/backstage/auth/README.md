# Authentication

Supplies the `Authorization: Bearer` header for Backstage requests.

| File              | Role                                                          |
| ----------------- | ------------------------------------------------------------- |
| `auth-manager.ts` | Reads a fixed token or a token file, and checks it before use |

## Behavior

| Source                 | When it is read                          | When a bad value is reported |
| ---------------------- | ---------------------------------------- | ---------------------------- |
| `BACKSTAGE_TOKEN`      | Once, at startup                         | The server does not start    |
| `BACKSTAGE_TOKEN_FILE` | For every request, so it can be replaced | That call fails              |

The file wins when both are set. `buildAuthConfig` in [`server.ts`](../../server.ts) makes that choice.

## Rules

- Surrounding whitespace is removed. A blank token, or one that an HTTP header cannot carry, is rejected.
- Error messages must never contain the token or the file path. Node.js errors can quote the token, so do not pass them on.
- This server does not create Backstage tokens or refresh them.

## Check a change

```bash
corepack yarn vitest run src/backstage/auth
```
