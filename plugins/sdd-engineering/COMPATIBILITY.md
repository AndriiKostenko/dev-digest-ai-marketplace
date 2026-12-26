# Compatibility

| Needs | Version | Why |
| :- | :- | :- |
| Claude Code | 2.1.110 or later | Installs the plugins listed in `dependencies` |
| Node.js | 18 or later | Runs the hooks and the skills' scripts |
| Git | Any recent version | Finds what changed, and keeps `.sdd/` out of commits |

Tested only with Claude Code 2.1.332 on macOS. The minimum comes from Claude Code's changelog and hasn't been tested.

- `plugin.json` has the same minimum in `engines`. Claude Code reads that field since 2.1.323. Older versions don't warn
  you.
- The one-line install, `claude plugin install … --marketplace …`, needs 2.1.292.
- Running the evals needs 2.1.269.

## Dependencies

| Plugin | Range | Used for |
| :- | :- | :- |
| `engineering-paved-path` | `^1.0.0` | Shared skills |
| `research-tools` | `^1.0.0` | `researcher` |
| `architecture-review` | `^1.0.0` | `architecture-reviewer`, the review in `run-plan` |

## Projects

The flow works with any language if you set the check commands. The shared skills cover TypeScript. Without a test command,
the agents report the check as "not configured", and a criterion that needs a test can't be marked as met.
