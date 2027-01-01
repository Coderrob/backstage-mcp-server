# Scripts

Commands behind the `package.json` scripts. Run them with `corepack yarn <script>` from the repository root.

## Checks

| File                      | Command              | Fails when                                                                                                            |
| ------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `check-source-layout.mjs` | `architecture:check` | A module or shell script has no test, or a local copy of the kernel is used                                           |
| `check-knowledge.mjs`     | `docs:check`         | A knowledge article has bad metadata, sources, or links                                                               |
| `check-readmes.mjs`       | `docs:check`         | A folder has no README, a README misses a file or lists one that is gone, or an inline link or heading link is broken |
| `check-manifest.mjs`      | `manifest:check`     | `tools-manifest.json` does not match the tools                                                                        |
| `check-package.mjs`       | `package:check`      | The npm package has an unexpected or missing file, or a bundle is not minified                                        |

`manifest:check`, `manifest:generate`, and `package:check` read the built server. Run `corepack yarn build` first, or they use old definitions.

## End-to-end tests

These start the built server as a separate process, so run `corepack yarn build` first. All except the live test use a fake Backstage.

| File                      | Command          | Covers                                                  |
| ------------------------- | ---------------- | ------------------------------------------------------- |
| `smoke-cli.mjs`           | `test:cli`       | Start through a link, tool list, one authenticated call |
| `smoke-all-tools.mjs`     | `test:tools`     | All 32 tools and the requests they send                 |
| `test-inspector.mjs`      | `test:inspector` | A second, independent MCP client                        |
| `test-live-backstage.mjs` | `test:live`      | One read from a real Backstage. Builds first            |
| `mcp-smoke-constants.mjs` | none             | Expected tool names and requests shared by the tests    |

## Other scripts

| File                                                        | Purpose                                                                                                                                            |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `generate-manifest.mjs`, `print-manifest.mjs`               | Write or print the tool manifest                                                                                                                   |
| `validate-build.sh`                                         | Check the built files                                                                                                                              |
| `run-bats.mjs`, `test-helper.bash`                          | Run the shell tests                                                                                                                                |
| `deps.sh`, `deps-crossplatform.sh`, `dependency-manager.sh` | Old dependency helpers. Some call Yarn 1 commands that no longer exist, so read this first: [reference](../docs/dependencies/tooling-reference.md) |
| `monitor.sh`                                                | Local health reports                                                                                                                               |

## Rules

- In `.mjs` files, keep functions within 30 lines and complexity at 3 or less, and document every function.
- Every `.sh` file needs a `.bats` test with the same name. The shell tests run in CI and may fail on Windows.
