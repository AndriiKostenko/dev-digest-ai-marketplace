---
type: regex
pattern: '\*\*AC-\d+\*\* (?!IF\b)(?:[^\n]|\n[ \t]+)*?\bshall\b(?:[^\n]|\n[ \t]+)*?\breason\b(?:[^\n]|\n[ \t]+)*?\[Verify: '
target: { source: file, path: docs/specs/SPEC-01-cancel-order.md }
---
