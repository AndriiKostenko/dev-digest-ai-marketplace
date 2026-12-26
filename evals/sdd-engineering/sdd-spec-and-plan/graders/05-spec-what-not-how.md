---
type: regex
pattern: '\*\*AC-\d+\*\*.*(orders\.(get|set)|\bMap\b|const |=>|throw new)'
match: not_contains
target: { source: file, path: docs/specs/SPEC-01-cancel-order.md }
---
