import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkReport, missedLint } from '../plugins/architecture-review/scripts/check-report.mjs';
import { cells, reportToCheck, tableRows, toolUses } from '../plugins/architecture-review/scripts/shared/report.mjs';

const CHECK = fileURLToPath(new URL('../plugins/architecture-review/scripts/check-report.mjs', import.meta.url));
const AGENT = 'architecture-review:architecture-reviewer';

const report = (verdict, ...rows) => [
  '## Architecture review', `**Verdict: ${verdict}**`, '', '### Findings',
  '| ID | Severity | Rule | Location | Evidence | Fix |', '| :- | :- | :- | :- | :- | :- |', ...rows, '', '### Not checked', 'None',
].join('\n');
const ROW = '| A1 | CRITICAL | R1 | `src/orders/service.ts:3` | imports `db` | use a port |';

test('complete reports pass', () => {
  assert.deepEqual(checkReport(report('CHANGES REQUESTED', ROW)), []);
  assert.deepEqual(checkReport(report('PASS')), []);
  assert.deepEqual(checkReport(report('PASS', '| None | — | — | — | — | — |')), []);
  assert.deepEqual(checkReport(report('PASS', '| A1 | SUGGESTION | R2 | `a.ts:1` | x | y |')), []);
  assert.deepEqual(checkReport('Nothing to review: no changes since origin/main.'), []);
});

test('incomplete reports are refused', () => {
  assert.match(checkReport('Looks good.')[0], /No verdict/);
  assert.match(checkReport(report('PASS', ROW))[0], /PASS, but/);
  assert.match(checkReport(report('BLOCKED', ROW.replace(':3', '')))[0], /no path:line/);
  assert.match(checkReport(report('BLOCKED', ROW.replace('CRITICAL', 'HIGH')))[0], /severity must be/);
  assert.match(checkReport(report('BLOCKED', ROW.replace('| R1 |', '| |')))[0], /name the rule/);
  assert.match(checkReport(report('PASS'), { missedLint: ['npm run lint'] })[0], /wasn't run: npm run lint/);
});

test('lint is required only for packages with changes', () => {
  const settings = { packages: { server: { path: 'server', lint: 'npm run lint:server' }, web: { path: './web/', lint: 'npm run lint:web' }, docs: { path: 'docs' } } };
  assert.deepEqual(missedLint(settings, ['server/src/a.ts', 'docs/a.md'], []), ['cd server && npm run lint:server']);
  assert.deepEqual(missedLint(settings, ['web/a.ts'], ['cd web && npm run lint:web 2>&1 | tail -5']), []);
  assert.deepEqual(missedLint(settings, ['serverless/a.ts'], []), []);
  assert.deepEqual(missedLint({ packages: { app: { path: '.', lint: 'npm run lint' } } }, ['a.ts'], []), ['npm run lint']);
  assert.deepEqual(missedLint({}, ['a.ts'], []), []);
  const same = { packages: { api: { path: 'api', lint: 'pnpm lint' }, web: { path: 'web', lint: 'pnpm lint' } } };
  assert.deepEqual(missedLint(same, ['api/a.ts', 'web/a.ts'], ['cd api && pnpm lint']), ['cd web && pnpm lint']);
});

test('report helpers', () => {
  const use = (name, input = {}) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
  const transcript = [use('Bash', { command: 'ls' }), '{"partial":', use('SubagentHandback', { message: 'x' })].join('\n');
  assert.deepEqual(toolUses(transcript).map((t) => t.name), ['Bash', 'SubagentHandback']);
  assert.equal(reportToCheck({ hook_event_name: 'SubagentStop', last_assistant_message: 'late' }, transcript), '');
  assert.equal(reportToCheck({ hook_event_name: 'SubagentStop', last_assistant_message: ' report ' }, ''), 'report');
  assert.deepEqual(cells('| `a \\| b` | **c** |'), ['a \\| b', 'c']);
  assert.deepEqual(tableRows('| A | B |\n|---|---|\n| 1 | 2 |'), [{ a: '1', b: '2' }]);
});

test('both events block a bad report, at most three times', () => {
  const dir = mkdtempSync(join(tmpdir(), 'report-'));
  const run = (input) => spawnSync('node', [CHECK], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
  const handback = (message, agent = AGENT, id = randomUUID()) =>
    ({ hook_event_name: 'PreToolUse', tool_name: 'SubagentHandback', agent_type: agent, agent_id: id, tool_input: { message } });
  try {
    const bad = handback('Looks good.');
    assert.deepEqual([1, 2, 3, 4].map(() => run(bad).status), [2, 2, 2, 0]);
    assert.match(run(handback('Looks good.')).stderr, /No verdict/);
    assert.equal(run(handback(report('PASS'))).status, 0);
    assert.equal(run(handback('Looks good.', 'other:agent')).status, 0);
    const stop = { hook_event_name: 'SubagentStop', agent_type: AGENT, agent_id: randomUUID(), last_assistant_message: 'Looks good.' };
    assert.equal(run(stop).status, 2);
    assert.equal(run({ ...stop, agent_id: randomUUID(), last_assistant_message: report('PASS') }).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
