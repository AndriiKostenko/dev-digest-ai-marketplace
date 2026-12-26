---
type: regex
pattern: '\*\*R\d+\*\* \[must\](?!(?:[^\n]|\n[ \t]+)*?AC-\d)'
match: not_contains
target: { source: file, path: docs/specs/SPEC-01-cancel-order.md }
---
