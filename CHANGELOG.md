# Changelog

## [Unreleased]

### Fixed

- **Oversized logs**: an error that holds a whole response body no longer floods the log. This comes from `@coderrob/mcp-kernel` 0.3.1, now the oldest version allowed.

## 2.0.0 - 2026-12-31

The first version published to npm.

### Breaking changes

- Upgraded to `@coderrob/mcp-kernel` 0.3, version 2 of the MCP TypeScript SDK, and Zod 4. Applications that use the exported schemas or `createBackstageServer` need the same major versions.
- Tools reject unknown input fields instead of ignoring them, so a misspelled option such as `dry_run` no longer turns a trial run into a real change.
- The server refuses to start when `BACKSTAGE_BASE_URL` does not start with `http://` or `https://`, or contains a user name or password. An address such as `localhost:7007` used to start the server, and then every call failed.
- The server refuses to start when `BACKSTAGE_TOKEN` is blank or contains line breaks or other characters that a header cannot carry.

### Fixed

- **Cancelled calls**: cancelling a call, a timeout, or a shutdown now also ends the Backstage requests that the call has open. Lookups that read many pages stop at once.
- **Starting through a link**: the command now starts when it is run through a linked path, such as a globally installed package on Linux or macOS. It previously exited without an error and served nothing.
- **Out-of-date reads**: a lookup that overlaps a Catalog change is no longer cached.
- **Client disconnects**: the server stops itself when its client disconnects, and running calls end without a reply. Open Backstage requests are cancelled, but a change that Backstage has already received may still go through. A script that pipes in requests must keep standard input open until it has read the replies.

### Changed

- `validate_entity` publishes a complete JSON Schema for entity fields, and tool results use compact JSON text.
- Error logs name the HTTP status, error type, or system code of a failed Backstage request, without its response body, URL, or credentials.
- Updated the Backstage Catalog packages. Zod 3 is no longer installed, which removes the last known advisory from the installed runtime packages.
- The package contains only the minified bundles, type declarations, README, and license. Source maps and the unused `dist/cli.mjs` are left out.
- Rewrote the README as a guide to setup, tools, limits, and common problems, and added a README to each source, script, and documentation folder.

## 1.1.0 - 2026-09-20

Released on GitHub only.

- Added 19 lookup tools for names, ownership, membership, dependencies, APIs, annotations, and orphans.
- Added a curated Backstage knowledge base and task guides for coding agents.

## 1.0.0 - 2026-09-19

Released on GitHub only.

- Added 13 Backstage Catalog tools, built on `@coderrob/mcp-kernel` and the official Backstage Catalog client.
- Added `BACKSTAGE_TOKEN_FILE`, which reads the token from a file for every request, so that it can be replaced without a restart.
- Empty Catalog filters are rejected instead of being ignored.
