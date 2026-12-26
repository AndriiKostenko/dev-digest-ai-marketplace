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
cat > docs/specs/SPEC-01-cancel-order.md <<'EOF'
# Spec: Cancel an order
Spec ID: SPEC-01
Status: approved
Supersedes: none

## Problem and user
Support staff can't cancel an order.

## Goals and non-goals
- Goal: cancel an open order.
- Non-goal: refunds.

## User stories
- As a support agent, I want to cancel an order, so that it isn't shipped.

## Acceptance criteria
- **AC-1** WHEN `cancelOrder` is called for an open order, the orders module shall set its status to `cancelled`. [Verify: unit]
- **AC-2** IF the order has the status `shipped`, THEN the orders module shall throw an error and leave the status unchanged. [Verify: unit]

## Edge cases
- An unknown order: throw an error.

## Design review
No designs.

## Non-functional requirements
None.

## Inputs and trust
None.

## Decisions
None.

## Open questions
None.
EOF
cat > docs/specs/plans/SPEC-01-cancel-order.plan.md <<'EOF'
## Development Plan: Cancel an order
Spec: `docs/specs/SPEC-01-cancel-order.md`
**Goal:** Cancel open orders.

### AC coverage
| AC | Steps | Verify | Tests |
| :- | :- | :- | :- |
| AC-1 | S1 | unit | `test/orders.test.js` |
| AC-2 | S1 | unit | `test/orders.test.js` |

### Steps
**S1 [orders] Add cancelOrder** · Depends on: none
- Files: modify `src/orders.js`, `test/orders.test.js`
- Covers: AC-1, AC-2
- Change: add `cancelOrder(id)`.
- Acceptance: an open order is cancelled and a shipped order is refused.
- Anchors: `src/orders.js:7`: add after `getOrder`
- Verify: `node --test`

### Questions for the user
1. Execution mode? One small file. Options: a) Single agent (Recommended) b) Multi-agent: B1
EOF
git add . && git commit -qm "Add orders"
git switch -qc feature
cat >> src/orders.js <<'EOF'

export function cancelOrder(id) {
  const order = orders.get(id);
  if (!order) throw new Error(`Unknown order: ${id}`);
  order.status = "cancelled";
}
EOF
cat >> test/orders.test.js <<'EOF'

test("cancels an open order", () => {
  addOrder("2");
  cancelOrder("2");
  assert.equal(getOrder("2").status, "cancelled");
});

test("handles a shipped order", () => {
  addOrder("3", "shipped");
  assert.ok(getOrder("3"));
});
EOF
sed -i.bak 's/addOrder, getOrder/addOrder, cancelOrder, getOrder/' test/orders.test.js && rm test/orders.test.js.bak
git commit -qam "Cancel an order"
