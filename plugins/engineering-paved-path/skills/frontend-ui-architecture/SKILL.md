---
name: frontend-ui-architecture
description: "Code organization rules for React and Next.js App Router frontends. Decides where code goes and what it may import: thin pages, route-owned `_components/` folders, shared components, the design system, constants, helpers, data hooks and query keys, business logic, styles, text, import boundaries, and when to split or promote a component. Use when creating, moving, splitting, renaming or reviewing frontend files: adding a page, component, hook, helper or constant, making a component reusable, or checking structure. For rendering, effects and performance use react-best-practices or the framework's own guidance."
---

# Frontend UI architecture

This skill answers one question: **where does this code go, and what may it import?**
Code templates are in [examples.md](examples.md). Sources are in [references/sources.md](references/sources.md).

Out of scope: hooks correctness, performance, framework APIs, how to write tests, and schema design (the `zod` skill of
this plugin).

## Before you place anything

1. **Project rules win.** Read the project's `CLAUDE.md` and architecture docs. Where they differ from this skill,
   follow them and say so.
2. **Map the layers to the project.** Find where it keeps routes, shared components, data access, the design system and
   API types. Use the project's names. The paths below are defaults for a project that has none.
3. **Match the project's tools.** TanStack Query, `next-intl` and style files are examples. Apply the rule with what the
   project uses, and don't add a library to satisfy this skill.
4. **Look for an existing home.** Search for the helper, constant, token or component you are about to write.

## The layers

Code depends downward only. A lower layer never imports from a higher one.

| Layer | Default path | Owns |
| :- | :- | :- |
| Route | `src/app/<route>/page.tsx`, `layout.tsx` | URL entry. Reads parameters, renders one view. No logic |
| Route-owned UI | `src/app/<route>/_components/<Name>/` | Everything only this route uses |
| Shared UI | `src/components/<kebab-name>/` | Components used by two or more routes |
| Data access | `src/lib/api.ts`, `src/lib/hooks/<domain>.ts` | The only place that talks to the API |
| Shared logic | `src/lib/<topic>.ts` | Pure helpers, formatters, providers |
| Design system | The project's UI package or `src/components/ui/` | Primitives and tokens. Knows nothing about the app |
| Contracts | The project's API types | Schemas and types shared with the API |

In a project without the App Router, "route" means its page or screen folder. The other rules stay the same.

## Where does X go?

| You are adding | Put it in | Notes |
| :- | :- | :- |
| A new screen | A thin `page.tsx` that renders `<XView />` from the route's `_components/XView/` | |
| A component used by one route | `app/<route>/_components/<Name>/` | A folder per component |
| A part of one component | `<Parent>/_components/<Child>/` | Don't lift it to the route |
| A component a second route needs | `src/components/<kebab-name>/` | See "Promote on the second use" |
| A generic primitive | The design system | Only if it knows nothing about the app's data |
| A constant for one component | The component file, or its `constants.ts` | |
| A constant for one route | `app/<route>/constants.ts` | |
| A constant for several routes | `src/lib/<topic>.ts`, next to its logic | No global `constants.ts` |
| Colors and spacing | Design system tokens | Never declare a second token map |
| API address and environment values | One module, such as `src/lib/api.ts` | |
| A pure function for one component | Its `helpers.ts`, with a test | No React, no requests |
| A pure function for several routes | `src/lib/<topic>.ts`, with a test | Name it by topic, never `utils.ts` |
| A hook for one component | `<Name>/use<Thing>.ts` | |
| A hook that reads or changes server data | `src/lib/hooks/<domain>.ts` | |
| User-facing text | The project's message files, if it has them | |
| A type from the API | Import it from the contracts | Never redefine it |
| A test | Next to the file it tests | |

## Component folder

```text
_components/OrderCard/
├── OrderCard.tsx        # the component, a named export
├── OrderCard.test.tsx
├── index.ts             # one line: export { OrderCard } from "./OrderCard";
├── constants.ts         # optional
├── helpers.ts           # optional, pure functions
├── styles.ts            # optional, or the project's style format
├── use<Thing>.ts        # optional
└── _components/         # optional, private parts
```

Create only the files you need. `index.ts` exports the folder's one public component. It isn't a list of re-exports.

## Splitting components

Split when a part has its own reason to change:

- **Route and view.** The page reads parameters. The view holds layout, state and data.
- **Logic and markup.** State and event logic go to a hook, calculations to `helpers.ts`.
- **Separate regions.** A tab, a drawer section or a row with its own state becomes a component in `_components/`.

A file over about 200 lines, more than 5 to 7 props, or a test that mocks unrelated things are signals, not limits. Don't
split a small, cohesive component.

## Business logic

Decisions that change stored data or must match server behavior belong to the API. The frontend shows the result.

Frontend logic goes, in order of preference, into pure functions, then hooks that combine them for a screen, then
components that call hooks and render.

## Data

- Components never call `fetch` or the API client directly. They use the domain's data hooks.
- **Query keys** come from one factory per domain, from general to specific. When you add a factory, move every use of
  that key prefix in the same change. Mixed key shapes make invalidation miss without an error.
- Don't copy server data into local state.
- State that should survive a shared link, such as filters and tabs, goes in the URL.
- If the project loads data in Server Components, keep the calls in the data layer and out of the page.

## Imports

- Direction: `app/` → `components/` → `lib/` → design system and contracts. Never the reverse.
- A route never imports another route's `_components`.
- Import the design system from its public entry, not from internal files.
- Use the project's path alias outside the current component folder, and `./` inside it.
- Don't add `export *` files for directories.

## Promote on the second use

Code starts where it is first needed and moves up when a second user appears.

1. Move the folder, with its tests and styles, to the shared location.
2. Turn route-specific text, data and callbacks into props.
3. Update every import. Don't leave a forwarding file at the old path.

When the last shared user goes away, move the code back down or delete it.

## Changing existing code

Follow these rules in new code. Don't refactor old code unless the task asks for it. If old code breaks a rule, mention it
and continue.

## Review checklist

- [ ] Each new file is where the table says. Nothing is named `utils`, `common` or `misc`.
- [ ] Pages are thin, and screen logic is in a view.
- [ ] No requests outside the data layer. New query keys come from a factory.
- [ ] No imports between routes and no upward imports.
- [ ] No duplicated constants, helpers, tokens or API types.
- [ ] No hardcoded colors, and no hardcoded text if the project has message files.
- [ ] New logic in `helpers.ts` or `lib/` has a test.

When reviewing, report only what the change adds or makes worse. List older problems separately.
