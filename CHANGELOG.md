# Changelog

## [Unreleased]

### Added

- **`BACKSTAGE_TOKEN_FILE` environment variable**: read the bearer token from a file instead of an env literal. The file is re-read on every outgoing request, so external rotation (e.g. by a sidecar refresh process) takes effect without restarting the server. Takes precedence over `BACKSTAGE_TOKEN` when both are set.

### Fixed

- **Backstage address**: `BACKSTAGE_BASE_URL` must now start with `http://` or `https://`. An address such as `localhost:7007` used to start the server, and then every call failed.
- **Cancelled calls**: cancelling a call, a timeout, or a shutdown now also ends the Backstage requests that the call has open. Lookups that read many pages stop at once.
- **Starting through a link**: the command now starts when it is run through a linked path, such as a globally installed package on Linux or macOS. It previously exited without an error and served nothing.
- **Out-of-date reads**: a lookup that overlaps a Catalog change is no longer cached.
- **Client disconnects**: the server stops itself when its client disconnects, and running calls end without a reply. Open Backstage requests are cancelled, but a change that Backstage has already received may still go through. A script that pipes in requests must keep standard input open until it has read the replies.
- **Catalog API correctness**: retained the official `@backstage/catalog-client` as the single owner of canonical query serialization, entity-reference chunking, missing-reference normalization, ancestry/facet/location paths, validation bodies, and location dry-run behavior; expanded adapter contract tests to pin those behaviors.
- **Authentication and Security**: Implemented comprehensive authentication system with AuthManager supporting multiple auth methods (Bearer, OAuth, API keys, Service accounts), automatic token refresh, rate limiting, security auditing, and input sanitization. Added security interceptors to API client and audit logging for all operations.
- **Response Format Optimization**: Added FormattedTextResponse and MultiContentResponse utilities with specific formatters for entities, entity lists, and locations. Updated key tools to use formatted responses for better LLM interaction while maintaining JSON fallback.
- **Error Handling**: Added comprehensive error handling to all 13 tools with try-catch blocks, proper error logging, and MCP-formatted error responses using ApiStatus.ERROR.
- **README Documentation**: Created comprehensive README with project description, installation steps, configuration guide, usage examples, API reference, and development instructions. All markdown linting issues resolved.
- **Zod Schema Definitions**: Replaced all `z.custom<Type>()` with proper Zod object schemas for tool parameters, enabling MCP server to register tools successfully.
- **Configuration Management**: Added environment variable support for `BACKSTAGE_BASE_URL` and `BACKSTAGE_TOKEN` with validation.
- **Tool Export Completeness**: Added missing export for `GetEntityFacetsTool` in `tools/index.ts`.
- **Path Resolution Issues**: Fixed tool loading paths for production builds, including ES module URL handling and correct directory resolution.
- **Test Suite Failures**: Fixed test mocking to properly test tool loading logic without filesystem dependencies.
- **TypeScript Configuration**: Added `isolatedModules: true` to tsconfig.json to resolve ts-jest warnings.
- **Linting Configuration**: Created `.eslintrc.json` with TypeScript support and fixed linting issues.

### Changed

- Upgraded to `@coderrob/mcp-kernel` 0.3, version 2 of the MCP TypeScript SDK, and Zod 4. Applications that use the exported schemas or `createBackstageServer` need the same major versions.
- Updated the Backstage Catalog packages. Zod 3 is no longer installed, which removes the last known advisory from the installed runtime packages.
- `validate_entity` publishes a complete JSON Schema for entity fields, and tool results use compact JSON text.
- Rewrote the README as a guide to setup, tools, limits, and common problems, and added a README to each source, script, and documentation folder.
- Error logs name the HTTP status, error type, or system code of a failed Backstage request, without its response body, URL, or credentials.
- Tools reject unknown input fields instead of ignoring them, so a misspelled option such as `dry_run` no longer turns a trial run into a real change.
- The server refuses to start when `BACKSTAGE_TOKEN` is blank or contains line breaks or other characters that a header cannot carry, or when `BACKSTAGE_BASE_URL` is not an absolute URL or contains a user name or password.
- Extracted the generic MCP runtime and logging contracts into the published `@coderrob/mcp-kernel` dependency; Backstage tools now consume its public package API.
- Empty Catalog filter records, string values, and value arrays are rejected during MCP input validation instead of becoming silent no-op filters.
- Updated tool metadata storage to use a global Map instead of Reflect metadata for better compatibility.
- Modified tool factory to properly extract tool classes from ES modules.
- Refactored test suite to use inheritance-based mocking for better isolation.

### Technical

- All tools now use proper Zod schemas matching Backstage CatalogAPI types.
- Server validates required environment variables on startup.
- Tool loading works in both development and production environments.
