---
type: regex
pattern: '\*\*R\d+\*\* \[must\](?:[^\n]|\n[ \t]+)*?\b[Rr]eason\b(?:[^\n]|\n[ \t]+)*?Covered by:(?:[^\n]|\n[ \t]+)*?AC-\d'
target: { source: file, path: docs/specs/SPEC-01-cancel-order.md }
---
