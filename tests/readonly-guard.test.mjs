import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkCall, checkCommand, projectChecks, shellExpansion, uniqOperands } from '../plugins/architecture-review/scripts/shared/readonly-guard.mjs';

const GUARD = fileURLToPath(new URL('../plugins/architecture-review/scripts/shared/readonly-guard.mjs', import.meta.url));
const AGENT = 'architecture-review:architecture-reviewer';

const allowed = (commands) => { for (const c of commands) assert.equal(checkCommand(c), null, c); };
const blocked = (commands) => { for (const c of commands) assert.notEqual(checkCommand(c), null, c); };

test('read commands pass', () => allowed([
  'git log -S rollupSeverities --oneline',
  'git -C server log --oneline -- src/modules/pulls | head -20',
  'git diff origin/main...HEAD --name-only',
  'git branch --show-current',
  'git grep -n -i -e foo -- src',
  "git log --format='%h (%s)' -3",
  'git log --format=%an | sort | uniq -c | sort -rn | head',
  'ls server/src && cat server/package.json | jq .scripts',
  "grep -rn 'AgentStats' server/src 2>/dev/null",
  'grep x a 2>/dev/null; ls',
  'git log --oneline 2>&1 | head -5',
  'find client/src -name "*.test.tsx" -not -path "*/node_modules/*"',
  'find . \\( -name a.ts \\)',
  'gh pr view 11',
  'cd server && git status',
  'sort -k2,2n -t, a',
  'uniq -f 1 a.txt',
  'cat server/.env.example',
]));

test('commands that write or run programs are blocked', () => blocked([
  'git commit -m x',
  'git push',
  'git checkout main',
  'git branch new-feature',
  'git -c core.pager=sh log',
  'git diff --output=/tmp/x',
  'git grep -Otrue x',
  "git grep --open='true' x",
  'echo hi > notes.md',
  'cat a >> b',
  'echo x >&2x',
  'ls >/dev/nullx',
  'ls $(rm -rf x)',
  'ls `whoami`',
  '(cd server && ls)',
  "ls *(e:'touch x':)",
  'rm -rf node_modules',
  'find . -name x -delete',
  'find . -exec rm {} ;',
  'sed -i s/a/b/ file',
  'npm install',
  'npm run lint',
  'node -e "1"',
  'sort -o out.txt in.txt',
  'sort -uo out.txt a',
  'sort --compress-program=sh a',
  'uniq a.txt b.txt',
  'file -C -m x',
  'sleep 5 &',
  'gh pr create',
  'FOO=1 ls',
  'tee out.txt',
]));

test('shell expansion that could rebuild a blocked flag is refused', () => {
  assert.match(shellExpansion('ls {a,b}'), /brace/);
  assert.match(shellExpansion('cat $HOME/x'), /\$/);
  assert.ok(checkCommand("sort -$'\\x6f' out a"));
  assert.equal(shellExpansion('grep -n "foo$" a.ts'), null);
  assert.equal(shellExpansion("grep -rn 'a{1,2}' src"), null);
  assert.deepEqual(uniqOperands(['-f', '2', '-c', 'in.txt']), ['in.txt']);
});

test('.env files are refused in every tool', () => {
  blocked(['cat server/.env', 'grep KEY .env', 'git show HEAD:server/.env', 'cat .env.local']);
  assert.ok(checkCall({ tool_name: 'Read', tool_input: { file_path: '/repo/.env' } }));
  assert.ok(checkCall({ tool_name: 'Grep', tool_input: { pattern: 'KEY', path: '/repo/.env.local' } }));
  assert.ok(checkCall({ tool_name: 'Grep', tool_input: { pattern: 'KEY', glob: '.env' } }));
  assert.equal(checkCall({ tool_name: 'Read', tool_input: { file_path: '/repo/.env.example' } }), null);
  assert.equal(checkCall({ tool_name: 'Read', tool_input: { file_path: '/repo/src/env.ts' } }), null);
});

test('project checks must match exactly', () => {
  const settings = { packages: { server: { path: 'server', lint: 'npm run lint --prefix server', test: 'npm test' }, docs: {} } };
  const checks = projectChecks(settings, ['lint']);
  assert.deepEqual(checks, ['npm run lint --prefix server']);
  const run = (command) => checkCall({ tool_name: 'Bash', tool_input: { command } }, checks);
  assert.equal(run('npm run lint --prefix server'), null);
  assert.equal(run('npm run lint --prefix server 2>&1 | tail -20'), null);
  assert.ok(run('npm run lint --prefix server --fix'));
  assert.ok(run('npm run lint --prefix server > out.txt'));
  assert.ok(run('npm run lint --prefix server && rm x'));
  assert.ok(run('npm test'));
  assert.deepEqual(projectChecks({}, ['lint']), []);
});

test('the hook acts only on the named agent', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  mkdirSync(join(dir, '.claude'));
  writeFileSync(join(dir, '.claude/sdd-engineering.json'), JSON.stringify({ packages: { app: { path: '.', lint: 'npm run lint' } } }));
  const run = (input) => spawnSync('node', [GUARD, '--agent', AGENT, '--checks', 'lint'], {
    input: typeof input === 'string' ? input : JSON.stringify({ tool_name: 'Bash', ...input }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
  });
  try {
    const push = { tool_input: { command: 'git push' } };
    assert.equal(run(push).status, 0, 'main session');
    assert.equal(run({ ...push, agent_type: 'other:agent' }).status, 0, 'another agent');
    const result = run({ ...push, agent_type: AGENT });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /read-only/);
    assert.equal(run({ agent_type: AGENT, tool_input: { command: 'npm run lint' } }).status, 0);
    assert.equal(run('not json').status, 0);
    assert.equal(run(`{"agent_type":"${AGENT}",`).status, 2, 'broken input from the agent is blocked');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
