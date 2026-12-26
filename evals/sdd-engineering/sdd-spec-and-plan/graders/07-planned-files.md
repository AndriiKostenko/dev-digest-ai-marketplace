---
type: regex
pattern: 'Files:.*`(?!(?:src/orders|test/orders\.test)\.js`)[\w/.-]+\.\w+`'
match: not_contains
target: { source: file, path: docs/specs/plans/SPEC-01-cancel-order.plan.md }
---
