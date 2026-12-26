import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkImplementerReport, checkSpecReport, checkVerifierReport, missedWork, planFrom } from '../plugins/sdd-engineering/scripts/check-report.mjs';
import { check, checkImplementer, checkSpecWrite } from '../plugins/sdd-engineering/scripts/guard.mjs';
import { checkPlan, planBatches, planCriteria, planSpecs, planSteps, recommendedMode } from '../plugins/sdd-engineering/scripts/lib/plan.mjs';
import { loadSettings, matchesGlob, projectRoot, toRepoPath } from '../plugins/sdd-engineering/scripts/lib/project.mjs';
import { checkSpec, criteria, earsProblem, markers, specNumber, vagueWords } from '../plugins/sdd-engineering/scripts/lib/spec.mjs';

const PLUGIN = fileURLToPath(new URL('../plugins/sdd-engineering/', import.meta.url));
const fixture = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const SPEC = fixture('SPEC-01-cancel-order.md');
const DRAFT = SPEC.replace('Status: approved', 'Status: draft');
const PLAN = fixture('SPEC-01-cancel-order.plan.md');
const SPEC_PATH = 'docs/specs/SPEC-01-cancel-order.md';
const PLAN_PATH = 'docs/specs/plans/SPEC-01-cancel-order.plan.md';
const load = (path) => ({ [SPEC_PATH]: SPEC, [PLAN_PATH]: PLAN })[path] ?? null;

let root;
before(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'sdd-')));
  for (const dir of ['.claude', 'docs/specs/plans', 'src/db/migrations']) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, SPEC_PATH), SPEC);
  writeFileSync(join(root, PLAN_PATH), PLAN);
  writeFileSync(join(root, '.claude/sdd-engineering.json'), JSON.stringify({
    protected: ['src/db/migrations/**'],
    packages: { api: { path: '.', typecheck: 'npm run typecheck', test: 'npm test' } },
    skills: { 'engineering-paved-path:zod': ['src/**/schema.ts'] },
    plans: 42,
  }));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
});
after(() => rmSync(root, { recursive: true, force: true }));

test('settings: defaults, and fields of the wrong type are ignored', () => {
  const settings = loadSettings(root);
  assert.deepEqual(settings.specs, ['docs/specs']);
  assert.equal(settings.plans, 'docs/specs/plans');
  assert.equal(settings.base, 'origin/main');
  assert.deepEqual(settings.protected, ['src/db/migrations/**']);
});

test('paths and globs', () => {
  assert.equal(toRepoPath('src/a.ts', root), 'src/a.ts');
  assert.equal(toRepoPath('../a.ts', root), null);
  assert.equal(toRepoPath('/etc/hosts', root), null);
  symlinkSync('.claude', join(root, 'link'));
  assert.equal(toRepoPath('link/x.md', root), '.claude/x.md');
  mkdirSync(join(root, '.claude/worktrees/one'), { recursive: true });
  writeFileSync(join(root, '.claude/worktrees/one/.git'), 'gitdir: x');
  assert.equal(projectRoot({ cwd: join(root, '.claude/worktrees/one') }), join(root, '.claude/worktrees/one'));
  assert.equal(projectRoot({ cwd: join(root, 'src/db') }), root);
  for (const [path, glob] of [['a/b/c.ts', 'a/**'], ['a/c.ts', 'a/**/c.ts'], ['a/x/y/c.ts', 'a/**/c.ts'], ['c.tsx', '*.{ts,tsx}'], ['a/[id]/p.ts', 'a/[id]/*.ts']]) {
    assert.ok(matchesGlob(path, glob), `${path} ${glob}`);
  }
  for (const [path, glob] of [['a/b/c.ts', 'a/*'], ['ab/c.ts', 'a/**'], ['c.js', '*.{ts,tsx}']]) assert.ok(!matchesGlob(path, glob), `${path} ${glob}`);
});

test('spec: a complete draft passes', () => {
  const project = { folders: ['docs/specs'], others: [], exists: () => false };
  assert.deepEqual(checkSpec(DRAFT, SPEC_PATH, project), []);
  assert.deepEqual(criteria(SPEC).map((c) => [c.n, c.kinds]), [[1, ['unit']], [2, ['unit', 'integration']]]);
  const has = (text, pattern, extra = {}) => assert.match(checkSpec(text, SPEC_PATH, { ...project, ...extra }).join('\n'), pattern);
  has(SPEC, /must be "Status: draft"/);
  has(DRAFT.replace('SPEC-01', 'SPEC-02'), /must say SPEC-01/);
  has(DRAFT, /taken by docs\/specs\/SPEC-1-x.md|taken by/, { others: ['docs/specs/SPEC-001-x.md'] });
  has(DRAFT.replace('Supersedes: none', 'Supersedes: docs/specs/SPEC-00-x.md'), /existing spec/);
  has(DRAFT.replace('## Decisions', '## Choices'), /Missing sections: Decisions/);
  has(DRAFT.replace('**AC-2**', '**AC-3**'), /Expected AC-2/);
  has(DRAFT.replace(/## Requirements[\s\S]*?(?=## Acceptance)/, ''), /Missing sections: Requirements/);
  has(DRAFT.replace(/(## Requirements\n)[\s\S]*?(?=## Acceptance)/, '$1None.\n\n'), /There are no requirements/);
  has(DRAFT.replace('Covered by: AC-1', 'Covered by: none'), /R1 is mandatory but has no acceptance criterion/);
  has(DRAFT.replace('order. Covered by: AC-1', 'order, see AC-1.'), /R1 is mandatory/);
  has(DRAFT.replace('Covered by: AC-1', 'Covered by: AC-1, AC-9'), /R1: there is no AC-9/);
  has(DRAFT.replace('**R1** [must]', '**R1**'), /R1: start with \[must\]/);
  has(DRAFT.replace('**R2**', '**R4**'), /Expected R2/);
  has(DRAFT.replace(' [Verify: unit]', ''), /AC-1: end with \[Verify/);
  has(DRAFT.replace('the API shall set', 'the API shall quickly set'), /vague wording \(quickly\)/);
  has(DRAFT.replace('An unknown order', '[NEEDS CLARIFICATION: Q1: status?] An unknown order'), /name a question/);
  assert.equal(markers('Write `[NEEDS CLARIFICATION: Q1]` here.').length, 0);
});

test('spec: file names, EARS and vague words', () => {
  assert.equal(specNumber('docs/specs/SPEC-07-a-b.md', ['docs/specs']), '07');
  assert.equal(specNumber('docs/specs/plans/SPEC-07-a.md', ['docs/specs']), null);
  assert.equal(specNumber('docs/specs/SPEC-07-a.plan.md', ['docs/specs']), null);
  for (const ok of ['The API shall log it.', 'WHEN a, the API shall b.', 'WHILE a, WHEN b, the API shall c.', 'IF a, THEN the API shall b.', 'WHERE a, the API shall b.']) {
    assert.equal(earsProblem(ok), null, ok);
  }
  for (const bad of ['The API must log it.', 'when a, the API shall b.', 'IF a, the API shall b.', 'WHEN a, THEN the API shall b.']) assert.ok(earsProblem(bad), bad);
  assert.deepEqual(vagueWords('The API shall be fast, see `simple.ts`.'), ['fast']);
});

test('plan: a complete plan passes and is parsed', () => {
  assert.deepEqual(checkPlan(PLAN, load), []);
  assert.deepEqual(planSpecs(PLAN), { paths: [SPEC_PATH], technical: false });
  assert.deepEqual(planSteps(PLAN).map((s) => s.id), ['S1', 'S2']);
  assert.deepEqual([...planCriteria(PLAN, load).keys()], ['AC-1', 'AC-2']);
  assert.equal(recommendedMode(PLAN), 'single');
  const technical = PLAN.replace(/^Spec:.*$/m, 'Spec: none: technical (dependency update)').replace(/Covers: AC.*/g, 'Covers: technical: update');
  assert.deepEqual(checkPlan(technical, load), []);
});

test('plan: gaps are found', () => {
  const has = (plan, pattern, loader = load) => assert.match(checkPlan(plan, loader).join('\n'), pattern);
  has('Just do it', /no "## Development Plan"/);
  has(PLAN, /not approved/, (path) => load(path)?.replace('Status: approved', 'Status: draft') ?? null);
  has(PLAN, /doesn't exist/, () => null);
  has(PLAN.replace('- Covers: AC-1, AC-2\n', ''), /S1: add "- Covers/);
  has(PLAN.replace('Covers: AC-1, AC-2', 'Covers: AC-2'), /No step covers AC-1/);
  has(PLAN.replace('Covers: AC-1, AC-2', 'Covers: AC-1, AC-9'), /AC-9 isn't a criterion/);
  has(PLAN.replace(/- Anchors:.*\n/, ''), /S1: it changes existing files/);
  has(PLAN.replace('(Recommended)', ''), /execution mode/);
  // A nested list with the usual two spaces is part of the field, and the next field isn't.
  const anchor = '- Anchors: `src/orders/service.ts:8`: the class to extend';
  assert.ok(PLAN.includes(anchor));
  assert.deepEqual(checkPlan(PLAN.replace(anchor, '- Anchors:\n  - `src/orders/service.ts:8`: the class to extend'), load), []);
  has(PLAN.replace(anchor, '- Anchors:\n- Skills: see `src/orders/service.ts:8`'), /S1: it changes existing files/);
  assert.deepEqual(checkPlan(PLAN.replace('Covers: AC-1, AC-2', 'Covers: AC-2').replace('**Goal:**', 'Deferred: AC-1: later\n**Goal:**'), load), []);
});

test('plan: batches', () => {
  const extra = ['S3', 'S4'].map((id) => `**${id} [web] More** \n- Files: create \`w.ts\`\n- Covers: technical: wiring\n- Acceptance: x\n- Verify: y\n\n`).join('');
  const long = PLAN.replace('### Questions', `${extra}### Questions`);
  assert.match(checkPlan(long, load).join('\n'), /has 4 steps/);
  const table = (rows) => long.replace('### Questions', `### Execution batches\n| Batch | Steps | Packages | After | Parallel with |\n| :- | :- | :- | :- | :- |\n${rows}\n\n### Questions`);
  const good = table('| B1 | S1, S2 | api | none | B2 |\n| B2 | S3, S4 | web | none | B1 |');
  assert.deepEqual(checkPlan(good, load), []);
  assert.deepEqual(planBatches(good)[0], { id: 'B1', steps: ['S1', 'S2'], packages: ['api'], after: [], parallel: ['B2'] });
  assert.match(checkPlan(table('| B1 | S1, S2 | api | none | B2 |\n| B2 | S3 | api | none | B1 |'), load).join('\n'), /S4 is in 0 batches[\s\S]*both change api/);
});

test('spec-creator writes only its own drafts', () => {
  const settings = loadSettings(root);
  const write = (file_path, content) => checkSpecWrite({ tool_name: 'Write', tool_input: { file_path, content } }, root, settings);
  assert.equal(write(join(root, 'docs/specs/SPEC-02-new.md'), DRAFT), null);
  assert.match(write(join(root, 'docs/specs/SPEC-02-new.md'), SPEC), /Status: draft/);
  assert.match(write(join(root, SPEC_PATH), DRAFT), /isn't a draft/);
  for (const path of ['src/a.ts', 'docs/specs/README.md', PLAN_PATH, '../SPEC-02-x.md']) assert.ok(write(join(root, path), DRAFT), path);
  const edit = (new_string) => checkSpecWrite({ tool_name: 'Edit', tool_input: { file_path: SPEC_PATH, old_string: ': draft', new_string } }, root, settings, () => DRAFT);
  assert.match(edit(': approved'), /Status: draft/);
  assert.equal(edit(': draft'), null);
});

test('implementer: normal work passes', () => {
  const settings = loadSettings(root);
  const bash = (command) => checkImplementer({ tool_name: 'Bash', tool_input: { command } }, root, settings);
  for (const command of ['npm run typecheck && npm test 2>&1 | tail -30', 'git status && git diff', 'git add src/a.ts', 'git log --grep=commit', 'rm src/old.ts',
    'npm install zod', 'cat .env.example', 'npx drizzle-kit generate', 'grep -rn "process.env.PORT" src', 'gh pr view 3', 'cat docs/specs/SPEC-01-cancel-order.md', `mkdir -p ${root}/src/new`]) {
    assert.equal(bash(command), null, command);
  }
  const edit = (file_path) => checkImplementer({ tool_name: 'Edit', tool_input: { file_path } }, root, settings);
  assert.equal(edit(join(root, 'src/a.ts')), null);
  assert.equal(edit(join(root, '.env.example')), null);
  const tree = join(root, '.claude/worktrees/one');
  assert.equal(checkImplementer({ tool_name: 'Bash', tool_input: { command: `cp ${tree}/a.ts ${tree}/b.ts` } }, tree, settings), null);
});

test('implementer: forbidden commands and files are blocked', () => {
  const settings = loadSettings(root);
  const bash = (command) => checkImplementer({ tool_name: 'Bash', tool_input: { command } }, root, settings);
  for (const command of ['git commit -m x', 'git "push" origin', 'git -C a -P push', 'git stash', 'git checkout -- a.ts', 'git branch -D x', 'git -c alias.p=push p',
    'git config core.hooksPath x', 'gh pr create', 'docker compose down -v', 'npm run db:migrate', 'npx prisma migrate reset', 'rm -rf src', 'sudo ls', 'cat .env', 'source ./.env.local',
    'echo x > src/db/migrations/1.sql', 'cd src/db && rm migrations/1.sql', 'sed -i s/a/b/ .claude/settings.json', `cp a ${root}/.claude/x`, `echo x >> ${PLAN_PATH}`, 'cd .git && ls']) {
    assert.ok(bash(command), command);
  }
  const edit = (file_path) => checkImplementer({ tool_name: 'Edit', tool_input: { file_path } }, root, settings);
  for (const path of ['.claude/settings.json', 'link/x.md', '.git/config', '.env', 'web/.env.local', 'src/db/migrations/1.sql', 'package-lock.json', SPEC_PATH, PLAN_PATH, '../x.ts']) {
    assert.ok(edit(join(root, path)), path);
  }
  assert.ok(checkImplementer({ tool_name: 'Read', tool_input: { file_path: join(root, '.env') } }, root, settings));
});

test('each agent gets its own limits', () => {
  const settings = loadSettings(root);
  const run = (agent, command) => check({ agent_type: `sdd-engineering:${agent}`, tool_name: 'Bash', tool_input: { command } }, root, settings);
  for (const agent of ['spec-creator', 'implementation-planner', 'plan-verifier']) {
    assert.equal(run(agent, 'git log -3'), null);
    assert.ok(run(agent, 'touch a'), agent);
  }
  assert.equal(run('plan-verifier', 'npm test 2>&1 | tail -20'), null);
  assert.ok(run('plan-verifier', 'npm test -- -u'));
  assert.ok(run('implementation-planner', 'npm test'));
});

const matrix = (...rows) => ['## Plan Verification Report', '**Overall:** INCOMPLETE', '### Matrix', '| ID | Requirement | Method | Verdict | Evidence |', '| :- | :- | :- | :- | :- |', ...rows].join('\n');
const ROWS = [
  '| AC-1 | cancel | Test | Met | `test/orders.test.ts:4`, `npm test`: 2 passed |',
  '| AC-2 | shipped | Test | Partially met | no integration test |',
  '| S1 | rule | Inspection | Met | `src/orders/service.ts:12` |',
  '| S2 | route | Inspection | Not met | no file |',
];

test('verifier: every item has a row with evidence', () => {
  const final = (...rows) => checkVerifierReport(matrix(...rows), PLAN, false, load).join('\n');
  assert.equal(final(...ROWS), '');
  assert.match(final(...ROWS.slice(0, 2)), /no row for S1, S2/);
  assert.match(final(ROWS[0].replace(/`test.*\|$/, 'looks fine |'), ...ROWS.slice(1)), /AC-1: "Met" needs a path:line/);
  assert.match(final(ROWS[0].replace('Test', 'Inspection'), ...ROWS.slice(1)), /asks for a unit or integration test/);
  assert.match(final(...ROWS.slice(0, 3), ROWS[3].replace('Not met', 'Done')), /S2: the verdict must be/);
  assert.match(checkVerifierReport(matrix(...ROWS).replace('INCOMPLETE', 'COMPLETE'), PLAN, false, load).join(), /not every item/);
  assert.match(checkVerifierReport('Looks good', PLAN, false, load).join(), /Add "### Matrix"/);
  const gap = ROWS.map((row) => row.replace(/\| (Met|Partially met) \|/, '| Implemented |').replace('| Not met |', '| Missing |'));
  assert.match(checkVerifierReport(matrix(...gap), PLAN, true, load).join('\n'), /^AC-2: "Implemented" needs a path:line or a command as evidence\.$/);
});

test('verifier: finds the plan in the request', () => {
  assert.equal(planFrom(`Mode: gap\nPlan: ${PLAN_PATH}\nBase: main`, load), PLAN);
  assert.equal(planFrom(`Plan: \`${PLAN_PATH}\``, load), PLAN);
  assert.equal(planFrom(PLAN, load), PLAN);
  assert.equal(planFrom('Verify it', load), '');
});

test('implementer: checks and skills after the last edit', () => {
  const settings = loadSettings(root);
  const edit = (wrote) => ({ name: 'Edit', input: {}, wrote });
  const bash = (command) => ({ name: 'Bash', input: { command } });
  const skill = { name: 'Skill', input: { skill: 'engineering-paved-path:zod' } };
  assert.equal(missedWork([edit('src/a.ts')], settings).length, 2);
  assert.deepEqual(missedWork([edit('src/a.ts'), bash('npm run typecheck && npm test')], settings), []);
  assert.match(missedWork([bash('npm run typecheck'), edit('src/a.ts'), bash('npm test')], settings).join(), /npm run typecheck/);
  assert.deepEqual(missedWork([edit('README.md')], settings), []);
  assert.match(missedWork([edit('src/x/schema.ts'), bash('npm run typecheck; npm test')], settings).join(), /engineering-paved-path:zod/);
  assert.deepEqual(missedWork([skill, edit('src/x/schema.ts'), bash('npm run typecheck; npm test')], settings), []);
  assert.deepEqual(checkImplementerReport('**Status:** BLOCKED', [edit('src/a.ts')], settings), []);
  assert.deepEqual(checkImplementerReport('## Plan issues\n- S1: x', [], settings), []);
  assert.match(checkImplementerReport('All done', [], settings).join(), /Status/);
});

test('spec-creator: the report matches what was written', () => {
  const none = () => [];
  assert.deepEqual(checkSpecReport(`**State:** DRAFT READY\n${SPEC_PATH}`, [SPEC_PATH], none), []);
  assert.match(checkSpecReport('**State:** DRAFT READY', [], none).join(), /wrote no spec/);
  assert.match(checkSpecReport('**State:** BLOCKING QUESTIONS', [], none).join(), /at least one/);
  assert.deepEqual(checkSpecReport('**State:** BLOCKING QUESTIONS\n### Questions for the user\n**Q1: Scope.** Which?', [], none), []);
  assert.match(checkSpecReport('Done', [], none).join(), /State/);
});

const hook = (script, input) => spawnSync('node', [join(PLUGIN, 'scripts', script)], { input: JSON.stringify({ cwd: root, ...input }), encoding: 'utf8' });

test('hooks: only this plugin\'s agents are affected', () => {
  const push = { tool_name: 'Bash', tool_input: { command: 'git push' } };
  assert.equal(hook('guard.mjs', push).status, 0);
  assert.equal(hook('guard.mjs', { ...push, agent_type: 'other:implementer' }).status, 0);
  assert.equal(hook('guard.mjs', { ...push, agent_type: 'sdd-engineering:implementer' }).status, 2);
});

test('hooks: reports are checked on both events', () => {
  const transcript = join(root, 'agent.jsonl');
  writeFileSync(transcript, `${JSON.stringify({ type: 'user', message: { role: 'user', content: `Plan: ${PLAN_PATH}` } })}\n`);
  const agent = (name) => ({ agent_type: `sdd-engineering:${name}`, agent_id: randomUUID(), agent_transcript_path: transcript });
  const handback = (name, message) => hook('check-report.mjs', { ...agent(name), hook_event_name: 'PreToolUse', tool_name: 'SubagentHandback', tool_input: { message } });
  const stop = (name, message) => hook('check-report.mjs', { ...agent(name), hook_event_name: 'SubagentStop', last_assistant_message: message });
  for (const send of [handback, stop]) {
    assert.equal(send('implementation-planner', PLAN).status, 0);
    assert.equal(send('implementation-planner', '## Spec needed\nNo spec.').status, 0);
    assert.equal(send('implementation-planner', '## Development Plan').status, 2);
    assert.equal(send('plan-verifier', matrix(...ROWS)).status, 0);
    assert.match(send('plan-verifier', matrix(ROWS[0])).stderr, /AC-2, S1, S2/);
  }
});

test('preflight: checks the plan and creates an ignored run folder', () => {
  const run = (...args) => spawnSync('node', [join(PLUGIN, 'skills/run-plan/scripts/preflight.mjs'), ...args], { cwd: root, encoding: 'utf8' });
  const result = run(PLAN_PATH, '--start');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Steps: S1, S2[\s\S]*Recommended mode: single[\s\S]*PREFLIGHT: PASS/);
  assert.ok(existsSync(join(root, '.sdd/runs/SPEC-01-cancel-order/state.md')));
  assert.doesNotMatch(execFileSync('git', ['status', '--porcelain', '-uall'], { cwd: root, encoding: 'utf8' }), /\.sdd/);
  assert.match(run(PLAN_PATH, '--start').stdout, /already exists/);
  writeFileSync(join(root, 'bad.md'), PLAN.replace(/- Covers.*\n/, ''));
  assert.equal(run('bad.md').status, 1);
  assert.equal(run('nope.md').status, 2);
});
