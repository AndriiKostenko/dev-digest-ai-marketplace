---
name: onion-architecture
description: "Onion (clean, hexagonal) architecture rules for TypeScript backends. Decides which ring server code belongs to and what it may import: domain rules, use cases and ports, repositories, adapters for external services, thin HTTP routes, composition, errors, transactions and tests per ring. Use when creating, moving, splitting or reviewing backend files: adding an endpoint, service, repository, port, adapter or background job, moving logic out of a route handler, or checking layering and import direction. Examples use Fastify, Drizzle and Zod, and the rules apply to other frameworks too."
---

# Onion architecture for backends

This skill answers one question: **which ring does this code belong to, and what may it import?**
Code templates are in [examples.md](examples.md). Sources are in [references/sources.md](references/sources.md).

Out of scope, use the matching skill of this plugin: Fastify hooks, plugins and serialization
(`fastify-best-practices`), query syntax and migrations (`drizzle-orm-patterns`), tables and indexes
(`postgresql-table-design`), schema API (`zod`).

## Before you place anything

1. **Project rules win.** Read the project's `CLAUDE.md` and architecture docs. Where they differ from this skill,
   follow them and say so.
2. **Map the rings to the project.** Find where it keeps routes, use cases, database access, external clients and
   wiring. Use the project's own names and folders. The names below are defaults for a project that has none.
3. **Check that the project wants rings.** If the code is a small script or follows another deliberate architecture,
   say so. Don't restructure it as a side effect of another task.
4. **Look for an existing home:** a port, adapter, repository method, contract or pure helper. Duplicates drift apart.

## The rings

Dependencies point **inward only**. An inner ring never names anything from an outer ring. Inner rings define
interfaces, and outer rings implement them.

```text
┌──────────────────────────────────────────────────┐
│ HTTP: routes.ts                                  │
│ Infrastructure: repository.ts, adapters/, db/    │
│   ┌──────────────────────────────────────────┐   │
│   │ Application: service.ts, ports.ts        │   │
│   │   ┌──────────────────────────────────┐   │   │
│   │   │ Domain: domain.ts, contracts     │   │   │
│   │   └──────────────────────────────────┘   │   │
│   └──────────────────────────────────────────┘   │
└──────────────────────────────────────────────────┘
Composition: module.ts wires one feature together. Only it knows every ring.
```

Slice the onion **per feature**: each `src/modules/<feature>/` holds its own rings. Avoid global `domain/` or
`infrastructure/` folders, unless the project already uses them.

| Ring | Default location | May import | Must not import |
| :- | :- | :- | :- |
| Domain | `modules/<m>/domain.ts` | Contract types, shared error classes, other domain files | Web framework, ORM, SDKs, database, adapters, any outer file |
| Application | `modules/<m>/service.ts`, `ports.ts` | Domain, ports, shared error classes | Database, ORM, web framework, SDKs, concrete adapters, repositories, routes, wiring |
| Infrastructure | `modules/<m>/repository.ts`, `src/adapters/`, `src/db/` | ORM, SDKs, domain, ports | Routes, web framework. Adapters and `src/db` never import feature modules |
| HTTP | `modules/<m>/routes.ts` | Application (through `module.ts`), domain, contracts | Database, ORM, repositories, SDKs |
| Composition | `modules/<m>/module.ts`, `src/app.ts` | Everything | Nothing imports `module.ts` except its own routes and the app |

- Skipping a ring inward is allowed: a route may import a domain type. Pointing outward never is.
- `import type` counts as an import. A service that imports a database row type depends on the database.
- A module uses another module only through its public `index.ts`, never its internals.

## Where does X go?

| You are adding | Put it in | Notes |
| :- | :- | :- |
| A business rule or calculation | `domain.ts` | Pure: data in, data out. Tested without mocks |
| An operation the API offers | A method in `service.ts` | Orchestrates domain and ports. Owns the transaction |
| An interface the use case needs | `ports.ts` | Shaped by the use case, not by the ORM or SDK |
| A port used by several modules | The project's shared ports file | |
| A database query | `repository.ts`, implementing the port | Split by aggregate when it grows |
| Mapping a row to a domain object | A private function in the repository | Rows never leave it |
| A client for an external system | `src/adapters/<name>/`, implementing a port | Add a fake for tests |
| An endpoint | `routes.ts` | Request and response schemas. Calls one use case |
| A request or response shape | The project's contracts, or the route file if only it uses it | Infer types from schemas |
| Mapping a domain object to a response | `toXDto` next to the routes | Skip it while both shapes are the same |
| Choosing implementations | `module.ts` | One place per module |
| A background job | Use case in `service.ts`, registration in `module.ts` | Parse the payload when it comes back |

Create only the files you need. When one role outgrows its file, turn it into a folder with the same name.

## Rules by topic

### HTTP

- **Thin routes.** A handler resolves the request context, calls one use case and returns the result. No queries, no
  business decisions, no loops over data.
- Every new or changed route has schemas for its input **and its response**. A response schema stops internal fields from
  leaking.
- Routes don't catch errors to set status codes. They throw, and one error handler maps errors to HTTP.
- Request and reply objects never reach a use case.

### Database

- Only repositories, the database folder and composition import the ORM or the schema.
- A repository implements its port and returns domain or contract types, never rows.
- If the system is multi-tenant, every query is scoped to the tenant.
- **The use case opens the transaction**, because it knows what must be atomic. The port offers
  `transaction(fn)`, and the repository implements it.
- Jobs, emails and API calls run after the commit. Otherwise they can refer to data that was rolled back.

### Boundary data

- Parse data from outside once, at the boundary: HTTP input, API responses, model output, job payloads. Inner rings trust
  the type.
- Don't hand-write a type that a schema already describes.

### Ports and adapters

- A use case reaches the outside world only through an interface.
- An adapter implements the port and turns the SDK's errors into the project's own.

### Composition

- Services take a **narrow object** with only what they use (`{ repos, jobs }`), never the whole container.
- Manual wiring in `module.ts` is enough. Don't add a dependency injection library for this.

### Errors

- Domain and application code throw the project's own error classes. They don't know HTTP status codes in new code.
- Never send a raw infrastructure error message to the client.

### Tests

| Ring | How to test |
| :- | :- |
| Domain | Plain values, no mocks |
| Application | Hand-written fakes that implement the ports. No casts, no patching of private fields |
| Repository | A real database, such as a test container |
| HTTP | The app built without listening, with injected requests |

## Enforcement

If the project has an import linter, run it first. It decides import rules, so don't repeat its findings.

If it has none and the user wants one, start from
[references/dependency-cruiser.cjs](references/dependency-cruiser.cjs) and adjust the paths. Record existing violations
in a baseline so only new ones fail. Never add your own violation to the baseline.

## Changing existing code

- **New module:** use the full shape.
- **New method in an old service:** use its existing repository. Don't add new direct database use because the file
  already has some. Restructuring is a separate task.
- **Duplicate queries:** search the repositories before writing one.
- **A baseline hides new uses** of an import it already lists. Check those files by eye.

To move logic out of a large handler, follow the recipe at the end of [examples.md](examples.md).

## Review checklist

- [ ] The import linter passes, and its baseline didn't grow.
- [ ] Each new file is in the right ring, and its name says its role.
- [ ] Handlers resolve context, call one use case and return. New or changed routes have response schemas.
- [ ] No ORM, schema or row types outside repositories.
- [ ] Services get narrow dependencies through the constructor.
- [ ] External systems are behind ports, with fakes for tests.
- [ ] Writes that belong together share one transaction, opened by the use case.
- [ ] Domain rules have plain unit tests, and use cases are tested with fakes.

When reviewing, report only what the change adds or makes worse. List older problems separately.
