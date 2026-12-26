# Spec: Cancel an order
Spec ID: SPEC-01
Status: approved
Supersedes: none

## Problem and user
Support staff cancel orders by hand in the database.

## Goals and non-goals
- Goal: staff cancel an order through the API.
- Non-goal: refunds.

## User stories
- As a support agent, I want to cancel an order, so that it isn't shipped.

## Requirements
- **R1** [must] Staff can cancel an open order. Covered by: AC-1
- **R2** [must] A shipped order can't be cancelled.
  Covered by: AC-2
- **R3** [optional] Staff can add a note. Covered by: none

## Acceptance criteria
- **AC-1** WHEN a client cancels an open order, the API shall set its status to `cancelled`. [Verify: unit]
- **AC-2** IF the order has shipped, THEN the API shall answer with status 409 and
  leave the order unchanged. [Verify: unit, integration]

## Edge cases
- An unknown order: status 404.

## Design review
No designs. Reviewed `src/orders`.

## Non-functional requirements
None.

## Inputs and trust
The order ID comes from the client and is validated.

## Decisions
- **D1 Status.** Cancelling is a status change, not a deletion.

## Open questions
None.
