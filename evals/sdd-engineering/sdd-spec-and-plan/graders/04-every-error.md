---
type: regex
pattern: '^(?=[\s\S]*AC-\d+\*\*.*Order has shipped)(?=[\s\S]*AC-\d+\*\*.*Order not found)(?=[\s\S]*AC-\d+\*\*.*Order can''t be cancelled)'
target: { source: file, path: docs/specs/SPEC-01-cancel-order.md }
---
