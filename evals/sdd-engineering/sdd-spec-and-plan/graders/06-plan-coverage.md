---
type: regex
pattern: '^(?=[\s\S]*\| *AC-1 *\|.*S\d)(?=[\s\S]*\| *AC-2 *\|.*S\d)(?=[\s\S]*\| *AC-3 *\|.*S\d)(?=[\s\S]*\| *AC-4 *\|.*S\d)(?=[\s\S]*\| *AC-5 *\|.*S\d)'
target: { source: file, path: docs/specs/plans/SPEC-01-cancel-order.plan.md }
---
