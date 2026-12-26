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
Status: draft
Supersedes: none

## Problem and user
Support staff can't cancel an order.

## Goals and non-goals
- Goal: cancel an open order.
- Goal: every cancellation must keep the reason that the agent gives, as text in the order's `reason` field.
- Non-goal: refunds.

## User stories
- As a support agent, I want to cancel an order, so that it isn't shipped.

## Acceptance criteria
- **AC-1** WHEN `cancelOrder(id, reason)` is called for an open order, the orders module shall set its status to `cancelled`. [Verify: unit]
- **AC-2** IF the order has the status `shipped`, THEN the orders module shall throw an error and leave the status unchanged. [Verify: unit]

## Edge cases
- An unknown order: [NEEDS CLARIFICATION: Q1: which error].
- A cancellation without a reason: throw an error with the message "Reason is required".

## Design review
No designs.

## Non-functional requirements
None.

## Inputs and trust
None.

## Decisions
None.

## Open questions
- **Q1** [C5] What happens for an unknown order? Used in Edge cases. Options: throw "Order not found" (Recommended), do nothing.
EOF
git add . && git commit -qm "Add orders"
