---
name: code-review
description: Reviews a diff for bugs, security issues and missing tests, then ranks what it finds.
allowed-tools: Read, Grep, Bash(git diff *)
---

# Code review

Current state: !`git status --short`

```!
git diff --stat
git log -1
```

Read every changed file. Write `!` before a command to run it.
