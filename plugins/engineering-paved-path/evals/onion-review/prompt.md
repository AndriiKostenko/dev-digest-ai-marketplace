---
description: Finds layering problems in a service and its route
max_turns: 12
timeout_seconds: 300
allowed_tools: [Skill, Read]
---

Review the layering of this change to our Fastify and Drizzle backend. All the code you need is here. Don't write files.

`src/modules/agents/service.ts`:

```ts
import { eq } from "drizzle-orm";
import * as t from "../../db/schema.js";
import type { AgentRow } from "../../db/rows.js";
import type { Container } from "../../platform/container.js";

export class AgentsService {
  constructor(private container: Container) {}

  async listEnabled(workspaceId: string): Promise<AgentRow[]> {
    return this.container.db.select().from(t.agents).where(eq(t.agents.workspaceId, workspaceId));
  }
}
```

`src/modules/agents/routes.ts`:

```ts
app.get("/agents/enabled", async (req) => {
  const { workspaceId } = await getContext(app.container, req);
  return new AgentsService(app.container).listEnabled(workspaceId);
});
```
