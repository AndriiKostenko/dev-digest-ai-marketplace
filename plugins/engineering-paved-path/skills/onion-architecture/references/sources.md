# Sources

Read on 2026-11-29, when the original version of this skill was written for dev-digest.

| Source | Used for |
| :- | :- |
| [Jeffrey Palermo: The Onion Architecture, part 1](https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/) and [part 4](https://jeffreypalermo.com/2013/08/onion-architecture-part-4-after-four-years/) | Direction of dependencies, interfaces defined inside |
| [Herberto Graça: Onion Architecture](https://herbertograca.com/2017/09/21/onion-architecture/) | Skipping rings inward |
| [Oliver Drotbohm: Sliced Onion Architecture](https://odrotbohm.github.io/2023/07/sliced-onion-architecture) | Rings per feature |
| [Robert C. Martin: The Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html) | Database rows don't cross boundaries |
| [Alistair Cockburn: Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/) | Ports and adapters |
| [Allegro Tech: Onion Architecture](https://blog.allegro.tech/2023/02/onion-architecture.html) | Transactions belong to the use case |
| [Mark Seemann: Composition Root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/) | Wiring in one place |
| [Alexis King: Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/) | Parsing at the boundary |
| [Fastify: Testing](https://fastify.dev/docs/latest/Guides/Testing) and [Type Providers](https://fastify.dev/docs/latest/Reference/Type-Providers/) | Route templates and tests |
| [Drizzle: Transactions](https://orm.drizzle.team/docs/transactions) | Repository template |
| [dependency-cruiser: Rules reference](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md) | Import rules |
