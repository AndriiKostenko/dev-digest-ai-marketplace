---
description: Moves a component to the shared folder when a second route needs it
max_turns: 12
timeout_seconds: 300
allowed_tools: [Skill, Read]
---

In our Next.js App Router project, `StatusFilter` is in `src/app/orders/_components/StatusFilter/` (component, test, styles and `index.ts`). It has the order statuses hardcoded. Now the `/invoices` page needs the same filter with other statuses.

Which files should go where, and what should change in the component and its imports? Our project has no written rules about this. Just describe the plan, don't write files.
