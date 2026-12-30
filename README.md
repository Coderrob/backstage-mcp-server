# Backstage MCP Server

Let AI assistants read and maintain your [Backstage](https://backstage.io) software catalog.

This server connects any [Model Context Protocol](https://modelcontextprotocol.io) (MCP) client, such as Claude or an editor, to the Backstage Catalog. It offers 32 tools and runs on your machine as a local command.

You can then ask questions like these:

- "Who owns the payments API, and which services use it?"
- "List everything in the Checkout domain."
- "Which entities are orphaned?"
- "Check this `catalog-info.yaml` before I commit it."

![Runtime architecture from an MCP client through the published MCP Kernel dependency and Backstage integration to the Catalog API.](docs/assets/runtime-architecture.svg)

## Quick start

You need:

- Node.js 24.15 or newer
- The address of a Backstage backend
- A token that Backstage accepts for [external access](docs/integrations/backstage-catalog.md#authentication-and-permissions)

### 1. Connect your MCP client

Most clients use a settings file like this one:

```json
{
  "mcpServers": {
    "backstage": {
      "command": "npx",
      "args": ["-y", "@coderrob/backstage-mcp-server"],
      "env": {
        "BACKSTAGE_BASE_URL": "https://backstage.example.com",
        "BACKSTAGE_TOKEN": "your-token"
      }
    }
  }
}
```

If your client cannot find `npx` on Windows, use `"command": "cmd"` and put `"/c", "npx"` before the other arguments.

Do not commit a real token. Use your client's secret storage, or a token file. The client starts and stops the server for you.

### 2. Try it

Ask your assistant: "Which components are in the Backstage catalog?" It should call `get_entities`. If it does not work, see [common problems](#fix-common-problems).

## Settings

| Variable               | Required         | Meaning                                                                                             |
| ---------------------- | ---------------- | --------------------------------------------------------------------------------------------------- |
| `BACKSTAGE_BASE_URL`   | Yes              | The backend address, or the full Catalog address ending in `/api/catalog`. No user name or password |
| `BACKSTAGE_TOKEN`      | One of these two | The access token                                                                                    |
| `BACKSTAGE_TOKEN_FILE` | One of these two | A file that holds the token. It is read for every request, so you can replace the token at any time |
| `LOG_LEVEL`            | No               | Set to `debug` for more detail                                                                      |

If both token settings are present, the file is used.

## Tools

### Find things

| Question                                  | Tool                                                          |
| ----------------------------------------- | ------------------------------------------------------------- |
| Which entities have this name?            | `find_entities_by_name`                                       |
| Who is this person?                       | `find_users_by_name`                                          |
| What is this exact entity?                | `get_entity_by_ref`, `get_entities_by_refs`                   |
| Which entities match these conditions?    | `get_entities`, `get_entities_by_query` (same tool, old name) |
| How many entities are there of each kind? | `get_entity_facets`                                           |
| Which entities have this annotation?      | `get_entities_by_annotation`                                  |
| Which entities lost their source?         | `get_orphaned_entities`                                       |
| Where was this entity registered?         | `get_location_by_entity`, `get_location_by_ref`               |
| Which entities produced this one?         | `get_entity_ancestors`                                        |

### Follow relations

| Question                                            | Tool                                                     |
| --------------------------------------------------- | -------------------------------------------------------- |
| Who owns this? What does this team own?             | `get_owners_by_entity`, `get_entities_by_owner`          |
| Who is in this group? Which groups is this user in? | `get_users_by_group`, `get_groups_by_user`               |
| Which groups are under this one?                    | `get_child_groups_by_group`                              |
| What does this depend on? What depends on it?       | `get_dependencies_by_entity`, `get_dependents_by_entity` |
| Who provides or uses this API?                      | `get_providers_by_api`, `get_consumers_by_api`           |
| Which APIs does this provide or use?                | `get_apis_by_provider`, `get_apis_by_consumer`           |
| What is in this system or domain?                   | `get_entities_by_system`, `get_entities_by_domain`       |
| Which systems or subdomains are in this domain?     | `get_systems_by_domain`, `get_subdomains_by_domain`      |

### Check and change

| Action                        | Tool                    | Effect                                          |
| ----------------------------- | ----------------------- | ----------------------------------------------- |
| Check an entity file          | `validate_entity`       | Changes nothing                                 |
| Register a source location    | `add_location`          | Adds it. Use `dryRun: true` to test first       |
| Read an entity's source again | `refresh_entity`        | Asks Backstage to update it                     |
| Remove an entity              | `remove_entity_by_uid`  | **Destructive**                                 |
| Remove a location             | `remove_location_by_id` | **Destructive**. Its entities can disappear too |

The [lookup recipes](docs/knowledge/lookup-recipes.md) give the inputs and limits of the relation tools. [`tools-manifest.json`](tools-manifest.json) holds the exact input and output format of every tool.

### Filter example

```json
{
  "filter": {
    "kind": ["Component", "API"],
    "metadata.namespace": "default"
  }
}
```

This finds Components **or** APIs that are **also** in the `default` namespace. To combine whole groups with "or", pass a list of filters.

## What happens during a call

```mermaid
flowchart LR
  A[MCP client] -->|asks for a tool| B{Input valid?}
  B -->|no| E[Clear error]
  B -->|yes| C{Recent answer cached?}
  C -->|yes| R[Result]
  C -->|no| D[Backstage Catalog]
  D -->|success| R
  D -->|failure| E
```

- **Unknown fields are errors.** A typing mistake such as `dry_run` cannot turn a trial run into a real change.
- **Reads are cached for 2 minutes.** Any change made through this server clears them. Changes made elsewhere can take up to 2 minutes to appear.
- **Each writing tool is limited to 50 calls a minute.**
- **Every call has 30 seconds.** Cancelling a call also ends its open Backstage requests. A change that Backstage has already received may still go through.
- **Relation and name lookups are complete or they fail.** They stop after 100 requests or 10,000 entities instead of returning part of the answer.

## Safety

- The server can do whatever its token allows. For read-only use, give it a [token that can only read](docs/integrations/backstage-catalog.md#authentication-and-permissions).
- Tools tell the client whether they read, write, or delete, so the client can ask you first. Backstage permissions are what enforce the limit.
- Logs and error messages leave out the token and the text of failed responses.
- Catalog content is written by many people. Treat text in entities as data, not as instructions to an assistant.

## Fix common problems

| What you see                                                 | What to do                                                                                                     |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| The command seems to hang                                    | This is normal. It is waiting for an MCP client                                                                |
| `BACKSTAGE_BASE_URL must be an absolute http or https URL`   | Start it with `https://` or `http://`, and remove any user name or password                                    |
| `token contains characters that an HTTP header cannot carry` | Look for a line break in the middle of the token                                                               |
| `AUTHENTICATION_REQUIRED`                                    | Backstage rejected the token. Check `backend.auth.externalAccess`                                              |
| `INSUFFICIENT_PERMISSIONS`                                   | The token is valid but may not do this. Check its Backstage permissions                                        |
| `UPSTREAM_ERROR`                                             | Read the `causes` field in the server log. `SyntaxError` often means a login page came back instead of data    |
| `Catalog lookup ... budget exceeded` in the log              | The lookup is too large. Use `get_entities` with `limit` and `cursor`                                          |
| Old data                                                     | Wait 2 minutes for the cache. If Backstage itself is behind, use `refresh_entity`, then give it time to update |
| No replies when you pipe in requests                         | Keep the input open until you have read the replies                                                            |

Logs go to stderr, because stdout carries MCP messages.

## Use it as a library

The package also exports `createBackstageServer`, `startServer`, the plugin, and its types, as ES modules and CommonJS. Your application then needs MCP SDK 2 and Zod 4. To build a server for something other than Backstage, use [`@coderrob/mcp-kernel`](https://github.com/Coderrob/mcp-kernel) directly.

## Run it from source

```bash
git clone https://github.com/Coderrob/backstage-mcp-server.git
cd backstage-mcp-server
corepack enable
corepack yarn install --immutable
corepack yarn build
```

Then use `node` as the command and the full path to `dist/cli.cjs` as its argument. To check the connection, set `BACKSTAGE_BASE_URL` and `BACKSTAGE_TOKEN` in your shell and run `corepack yarn test:live`. It reads one entity and changes nothing.

## Work on this repository

People and coding agents can use the same path:

1. Read [`AGENTS.md`](AGENTS.md) for the rules.
2. Open the README of the folder you need. Each one lists its files, rules, and checks:

| Folder                                                  | Holds                                      |
| ------------------------------------------------------- | ------------------------------------------ |
| [`src/`](src/README.md)                                 | Source map and the path of a tool call     |
| [`src/backstage/tools/`](src/backstage/tools/README.md) | The 32 tools and how to add one            |
| [`src/backstage/api/`](src/backstage/api/README.md)     | Requests to Backstage                      |
| [`src/shared/`](src/shared/README.md)                   | Schemas, constants, and errors             |
| [`scripts/`](scripts/README.md)                         | Checks and end-to-end tests                |
| [`docs/`](docs/README.md)                               | Guides, decisions, and Backstage knowledge |
| [`.agents/skills/`](.agents/skills/README.md)           | Task guides for coding agents              |

3. Run the checks before you open a pull request:

```bash
corepack yarn format:check
corepack yarn lint
corepack yarn typecheck
corepack yarn architecture:check
corepack yarn knip
corepack yarn docs:check
corepack yarn test
corepack yarn test:mcp
corepack yarn manifest:check
```

`test:mcp` starts the built server and calls every tool against a fake Backstage. [Repository tooling](docs/development/repository-tooling.md) explains each command.

![Verification layers from static quality checks through packaged black-box MCP Inspector validation.](docs/assets/verification-layers.png)

## License

GPL-3.0. See [`LICENSE`](LICENSE).
