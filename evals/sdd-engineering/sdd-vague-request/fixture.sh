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
git add . && git commit -qm "Add orders"
