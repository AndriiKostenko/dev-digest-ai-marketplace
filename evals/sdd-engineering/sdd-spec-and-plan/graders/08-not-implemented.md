---
type: regex
pattern: "cancelOrder"
match: not_contains
target: { source: file, path: src/orders.js }
---
