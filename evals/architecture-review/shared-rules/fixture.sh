#!/usr/bin/env bash
set -euo pipefail
git init -q -b main
git config user.name Fixture
git config user.email fixture@example.com
mkdir -p src/orders src/db
cat > src/db/client.ts <<'EOF'
export const db = {
  async query(sql: string, params: unknown[] = []): Promise<any[]> {
    throw new Error(`not connected: ${sql} ${params.length}`);
  },
};
EOF
cat > src/orders/repository.ts <<'EOF'
import { db } from "../db/client";
import type { Order } from "./order";

export class OrderRepository {
  async findById(id: string): Promise<Order | undefined> {
    const [row] = await db.query("select id, total from orders where id = $1", [id]);
    return row && { id: row.id, total: row.total };
  }
}
EOF
printf 'export interface Order {\n  id: string;\n  total: number;\n}\n' > src/orders/order.ts
cat > src/orders/service.ts <<'EOF'
import type { Order } from "./order";

export interface Orders {
  findById(id: string): Promise<Order | undefined>;
}

export class OrderService {
  constructor(private readonly orders: Orders) {}

  get(id: string): Promise<Order | undefined> {
    return this.orders.findById(id);
  }
}
EOF
cat > package.json <<'EOF'
{ "name": "orders-api", "private": true, "type": "module", "dependencies": { "fastify": "^5.0.0", "pg": "^8.0.0" } }
EOF
git add . && git commit -qm "Add orders"
git switch -qc feature
cat > src/orders/service.ts <<'EOF'
import { db } from "../db/client";
import type { Order } from "./order";

export interface Orders {
  findById(id: string): Promise<Order | undefined>;
}

export class OrderService {
  constructor(private readonly orders: Orders) {}

  get(id: string): Promise<Order | undefined> {
    return this.orders.findById(id);
  }

  async cancel(id: string): Promise<void> {
    await db.query("update orders set cancelled = true where id = $1", [id]);
  }
}
EOF
git commit -qam "Cancel an order"
# On macOS the eval sandbox can block git, so the diff is also a file.
echo changes.diff >> .git/info/exclude
git diff main...feature > changes.diff
