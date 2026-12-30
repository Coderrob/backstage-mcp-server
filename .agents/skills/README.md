# Agent skills

Short task guides for coding agents. Load only the one that fits the task.

| Read                                                        | For                                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Catalog lookup](backstage-catalog-lookup/SKILL.md)         | Answering questions with the tools: names, ownership, membership, dependencies, and APIs |
| [Entity maintenance](backstage-entity-maintenance/SKILL.md) | Reviewing or changing entity YAML, annotations, kinds, and relations                     |
| [MCP maintenance](backstage-mcp-maintenance/SKILL.md)       | Changing the tools or the knowledge base in this repository                              |

The skills rely on the [knowledge base](../../docs/knowledge/README.md). `corepack yarn docs:check` checks both, but a new skill must also be added to the list in `scripts/check-knowledge.mjs`.
