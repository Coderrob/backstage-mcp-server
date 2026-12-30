# Workflows

| File                        | Runs on                            | Does                                                                             |
| --------------------------- | ---------------------------------- | -------------------------------------------------------------------------------- |
| `ci.yml`                    | Pull requests and pushes to `main` | All checks, a trial build of the npm package, and a review of dependency changes |
| `release.yml`               | Tags that start with `v`           | Repeats the checks, publishes to npm, and creates the GitHub release             |
| `dependabot-auto-merge.yml` | Dependabot pull requests           | Turns on auto-merge for minor and patch updates                                  |

## Rules

- `main` requires the `build`, `publish-test`, and `dependency-review` jobs to pass. If you rename one, update the repository ruleset too, or no pull request can merge.
- Pin every action to a full commit and keep the version in a comment.
- Follow the [release steps](../../docs/dependencies/maintenance-and-upgrades.md#release-steps).
- Auto-merge also needs **Allow auto-merge** in the repository settings. An update waits for the required checks before it merges.
- A release tag must match the version in `package.json`: `v1.2.3`, or `v1.2.3_` followed by the start of the commit SHA.
- Update settings are in [`dependabot.yml`](../dependabot.yml) and explained in [maintenance and upgrades](../../docs/dependencies/maintenance-and-upgrades.md).
