#!/usr/bin/env bash
set -euo pipefail
git init -q -b main
git config user.name Fixture
git config user.email fixture@example.com
mkdir -p .claude docs/specs/plans src test
cat > package.json <<'EOF'
{ "name": "orders", "private": true, "type": "module", "scripts": { "test": "node --test" } }
EOF
cat > CLAUDE.md <<'EOF'
# Orders

`src/orders.js` holds the rules for orders. Tests are in `test/` and use `node:test`. Run them with `node --test`. There are no dependencies.
EOF
cat > .claude/sdd-engineering.json <<'EOF'
{ "base": "main", "packages": { "orders": { "path": ".", "test": "node --test" } } }
EOF
cat > src/orders.js <<'EOF'
const orders = new Map();

export function addOrder(id, status = "open") {
  orders.set(id, { id, status });
}

export function getOrder(id) {
  return orders.get(id);
}
EOF
cat > test/orders.test.js <<'EOF'
import assert from "node:assert/strict";
import { test } from "node:test";
import { addOrder, getOrder } from "../src/orders.js";

test("returns an added order", () => {
  addOrder("1");
  assert.equal(getOrder("1").status, "open");
});
EOF
mkdir -p .sdd/runs/SPEC-01-cancel-order/reports
echo '*' > .sdd/.gitignore
cat > .sdd/runs/SPEC-01-cancel-order/state.md <<'EOF'
# Run SPEC-01-cancel-order

Phase: done
Mode: multi

## Batches
| Batch | Status | Report |
| :- | :- | :- |
| B1 | DONE | 01-implementer-B1.md |

## Findings
| ID | Source | Severity | Location | Problem | Status | Attempts |
| :- | :- | :- | :- | :- | :- | :- |
| L1 | plan-verifier | Missing | `src/orders.js:12` | AC-2: a shipped order is cancelled | fixed | 2 |
EOF
cat > .sdd/runs/SPEC-01-cancel-order/reports/01-implementer-B1.md <<'EOF'
## Implementation report: Cancel an order
**Status:** DONE

### Deviations from the plan
- I read `CLAUDE.md` for the test command, and it isn't there. I found it in `package.json`.
EOF
cat > .sdd/runs/SPEC-01-cancel-order/reports/02-plan-verifier-gap.md <<'EOF'
## Plan gap report
**Overall:** GAPS FOUND

### Gaps to fix
- AC-2: `src/orders.js:12` cancels a shipped order.
EOF
git add . && git commit -qm "Add orders"
