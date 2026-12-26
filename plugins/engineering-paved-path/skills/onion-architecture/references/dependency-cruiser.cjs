/**
 * Starting point for onion architecture import rules, for a project with src/modules/<feature>/.
 * Copy it to .dependency-cruiser.cjs, then adjust the paths and the package list to the project.
 *
 * Run:      depcruise src --config .dependency-cruiser.cjs --ignore-known
 * Baseline: depcruise src --config .dependency-cruiser.cjs --output-type baseline > .dependency-cruiser-known-violations.json
 * Regenerate the baseline only after fixing old violations, never to hide new ones.
 */

/** Infrastructure npm packages: allowed only in the outer rings. */
const INFRA_PACKAGES =
  'node_modules/(fastify|@fastify|fastify-[^/]+|drizzle-orm|postgres|openai|@anthropic-ai|octokit|@octokit)/';

/** Files allowed to touch the database: repositories, the db folder itself, and composition. */
const DB_ALLOWED_FROM = [
  '^src/db/',
  '^src/modules/[^/]+/(repository\\.ts$|repository/|module\\.ts$)',
  '\\.repo\\.ts$',
  '^src/platform/container\\.ts$',
  '^src/app\\.ts$',
];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'onion-domain-pure',
      severity: 'error',
      comment:
        'Domain ring (modules/<m>/domain.ts or domain/) depends on nothing outside the domain: only contracts, ' +
        'platform/errors and other domain files.',
      from: { path: '^src/modules/[^/]+/domain(\\.ts$|/)' },
      to: {
        path: [
          INFRA_PACKAGES,
          '^src/(db|adapters)/',
          '^src/platform/(?!errors\\.ts$)',
          '^src/modules/[^/]+/(routes|service|repository|ports|module|application)(\\.ts$|/)',
        ],
      },
    },
    {
      name: 'onion-application-no-infra',
      severity: 'error',
      comment:
        'Application ring (service.ts, application/, ports.ts) talks to the outside only through ports. No DB, no Drizzle, no Fastify, ' +
        'no SDKs, no repository implementations, no routes, no Container. Receive dependencies through the constructor (see module.ts).',
      from: { path: '^src/modules/[^/]+/(service\\.ts$|ports\\.ts$|application/)' },
      to: {
        path: [
          INFRA_PACKAGES,
          '^src/db/',
          '^src/platform/container\\.ts$',
          '^src/modules/[^/]+/(routes|repository|module)(\\.ts$|/)',
          '\\.repo\\.ts$',
        ],
      },
    },
    {
      name: 'onion-application-adapters-type-only',
      severity: 'error',
      comment:
        'The application ring may import a port interface that lives next to its adapter (import type), never a concrete adapter.',
      from: { path: '^src/modules/[^/]+/(service\\.ts$|ports\\.ts$|application/)' },
      to: { path: '^src/adapters/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'onion-routes-no-persistence',
      severity: 'error',
      comment:
        'HTTP ring (routes.ts or routes/) validates, calls a use case and maps the result to a DTO. ' +
        'It never queries the database or a repository directly.',
      from: { path: '^src/modules/[^/]+/routes(\\.ts$|/)' },
      to: {
        path: ['^src/db/', 'node_modules/(drizzle-orm|postgres)/', '^src/modules/[^/]+/(repository\\.ts$|repository/)', '\\.repo\\.ts$'],
      },
    },
    {
      name: 'onion-db-only-in-repositories',
      severity: 'error',
      comment: 'Only repositories, src/db and composition import src/db or drizzle-orm.',
      from: { pathNot: DB_ALLOWED_FROM },
      to: { path: ['^src/db/', 'node_modules/drizzle-orm/'] },
    },
    {
      name: 'onion-adapters-not-modules',
      severity: 'error',
      comment: 'Adapters implement ports for any feature; they never import a feature module.',
      from: { path: '^src/adapters/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'onion-platform-not-modules',
      severity: 'error',
      comment:
        'platform/ is cross-cutting infrastructure. It must not import feature modules: wire modules in app.ts or modules/<m>/module.ts.',
      from: { path: '^src/platform/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'onion-db-not-upward',
      severity: 'error',
      comment: 'src/db (schema, client, migrations) is the innermost infrastructure; it does not import modules, adapters or platform.',
      from: { path: '^src/db/' },
      to: { path: '^src/(modules|adapters|platform)/' },
    },
    {
      name: 'onion-cross-module-via-index',
      severity: 'warn',
      comment:
        "A module uses another module only through that module's public index.ts, never its internals.",
      from: { path: '^src/modules/([^/]+)/' },
      to: { path: '^src/modules/', pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'] },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular imports break the one-way dependency rule.',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    exclude: { path: ['^src/db/migrations/', '\\.test\\.ts$'] },
    tsPreCompilationDeps: true,
    // With pnpm, keeps package paths, and so the baseline, the same across installs.
    preserveSymlinks: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
  },
};
