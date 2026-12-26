## Development Plan: Cancel an order
Spec: `docs/specs/SPEC-01-cancel-order.md` · Branch `feature` @ `abc1234`
**Goal:** Cancel open orders through the API.

### AC coverage
| AC | Steps | Verify | Tests |
| :- | :- | :- | :- |
| AC-1 | S1 | unit | `test/orders.test.ts` |
| AC-2 | S1, S2 | unit, integration | `test/orders.test.ts` |

### Steps
**S1 [api] Add the cancel rule** · Depends on: none
- Files: modify `src/orders/service.ts`, `test/orders.test.ts`
- Covers: AC-1, AC-2
- Change: add `cancel(id)`.
- Acceptance: a shipped order is refused.
- Anchors: `src/orders/service.ts:8`: the class to extend
- Verify: `npm test`

**S2 [api] Add the route** · Depends on: S1
- Files: create `src/orders/routes.ts`
- Covers: AC-2
- Change: add `POST /orders/:id/cancel`.
- Acceptance: status 409 for a shipped order.
- Verify: `npm test`

### Questions for the user
1. Execution mode? The change is small. Options: a) Single agent (Recommended) b) Multi-agent: B1, B2
