#!/usr/bin/env node
// PreToolUse hook with the limits of this plugin's agents. The main session and other agents pass untouched.
//
//   spec-creator             read-only Bash; writes only its own drafts in the `specs` folders
//   implementation-planner   read-only Bash
//   plan-verifier            read-only Bash plus the project's checks
//   implementer              no commits, pushes or destructive commands; no edits to protected files
//
// Exit 2 blocks the call, and the agent sees the reason. This checks the text of a command and isn't a sandbox.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSettings, isInside, matchesAny, projectRoot, toRepoPath } from './lib/project.mjs';
import { specNumber, specStatus } from './lib/spec.mjs';
import { checkCall, projectChecks } from './shared/readonly-guard.mjs';

const PLUGIN = 'sdd-engineering:';
const WRITE_TOOLS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'];
const targetOf = (input) => input.tool_input?.file_path ?? input.tool_input?.notebook_path;

// Options between `git` and its subcommand, so `git -C dir push` is still a push.
const GIT = String.raw`\bgit\b(?:\s+(?:-[Cc]\s+\S+|-\S+))*\s+`;
const FORBIDDEN = [
  [new RegExp(`${GIT}(commit|push|pull|reset|checkout|switch|stash|rebase|merge|cherry-pick|revert|clean|tag|am|restore|worktree|update-ref|filter-branch)\\b`), 'the user decides on commits, branches and other git changes'],
  [new RegExp(`${GIT}branch\\s+(?:\\S+\\s+)*-[dDmMcC]\\b`), 'the user decides on branches'],
  [new RegExp(`${GIT}config\\b(?!\\s+(?:--get|--get-all|--get-regexp|--list|-l)\\b)`), "don't change the git configuration"],
  [/\bgit\b[^;&|\n]*\s(?:-c\s*|--config-env[=\s])alias\./i, 'git aliases hide the real command'],
  [/\bgh\b(?!\s+(?:pr|issue)\s+(?:view|list|diff|checks)\b)/, 'gh may only read pull requests and issues'],
  [/\bdocker(?:\s+compose|-compose)?\b[^;&|\n]*\b(down|rm|stop|kill|prune|volume)\b/, 'it could stop containers or delete their data'],
  [/\b(?:pnpm|npm|yarn|bun)\s+(?:run\s+)?db:(?:migrate|seed|push|drop|reset)\b/, 'it changes a database; list it as a follow-up for the user'],
  [/\b(?:drizzle-kit\s+(?:migrate|push|drop)|prisma\s+(?:migrate|db)\s+(?:dev|deploy|reset|push|seed))\b/, 'it changes a database; list it as a follow-up for the user'],
  [/\brm\s+(?:-\S*[rR]\S*|--recursive)\b/, 'recursive rm; delete planned files one by one'],
  [/\bsudo\b/, 'sudo'],
  [/\b(?:cd|pushd)\s+(?:\S*\/)?\.(?:claude|git)(?![\w.-])/i, "don't work inside .claude or .git"],
];
// Redirection to a file, except /dev/null and 2>&1, or a program that can write one.
const WRITES = /(?:^|[^<>])(?:\d*|&)(?:>>|>(?!>))(?!\s*\/dev\/null\b|&(?:\d+|-)(?=$|[\s;|&)]))|\b(?:tee|mv|cp|rm|truncate|ln|dd|python3?|perl|ruby)\b|\bsed\s+(?:-\S+\s+)*-i|\bnode\s+(?:-e|--eval|-p|--print)\b/;
const ENV_FILE = /(^|\/)\.env(?!\.example$)(\.[^/]*)?$/i;
const ENV_IN_COMMAND = /(^|[\s/=:<])\.env(?!\.example\b)(?![\w-])/i;

/** Why a file can't be changed by the implementer, or null. */
function protectedFile(path, settings) {
  if (/^\.git(\/|$)/i.test(path)) return '.git is off limits';
  if (/^\.claude(\/|$)/i.test(path)) return 'agent, skill and settings files are off limits';
  if (ENV_FILE.test(path)) return '.env files hold secrets';
  if (specNumber(path, settings.specs) || isInside(path, settings.plans)) return 'the spec and the plan are fixed input';
  if (matchesAny(path, settings.protected)) return 'the project protects this path in .claude/sdd-engineering.json';
  return null;
}

/** @returns {string|null} reason to block the implementer's call, or null */
export function checkImplementer(input, root, settings) {
  const args = input.tool_input ?? {};
  if (WRITE_TOOLS.includes(input.tool_name)) {
    const path = toRepoPath(targetOf(input), root);
    if (path === null) return `${targetOf(input)} is outside the project`;
    if (/(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lock)$/i.test(path)) return `${path}: the package manager writes lockfiles`;
    const reason = protectedFile(path, settings);
    return reason && `${path}: ${reason}`;
  }
  if (input.tool_name !== 'Bash') return checkCall(input);

  // Without quotes, `git "push"` is still a push. Without the root, paths in a worktree under .claude/ aren't protected.
  const command = String(args.command ?? '').replace(/["'`\\]/g, '').split(`${root}/`).join('');
  for (const [pattern, reason] of FORBIDDEN) {
    const match = command.match(pattern);
    if (match) return `${match[0].trim()}: ${reason}`;
  }
  if (ENV_IN_COMMAND.test(command)) return '.env files hold secrets; read .env.example for variable names';
  if (WRITES.test(command)) {
    // A relative path counts from the root and from every folder that the command enters.
    const folders = ['.', ...[...command.matchAll(/\b(?:cd|pushd)\s+([^\s;|&]+)/g)].map((m) => m[1])];
    const words = command.split(/[\s;|&<>()=]+/).filter((word) => word && !word.startsWith('-'));
    for (const word of words) {
      for (const folder of folders) {
        const path = toRepoPath(resolve(root, folder, word), root);
        const reason = path && protectedFile(path, settings);
        if (reason) return `${path}: ${reason}`;
      }
    }
  }
  return null;
}

/** The file's text after an Edit or MultiEdit. */
function applyEdits(text, edits) {
  let result = text;
  for (const { old_string: from, new_string: to = '', replace_all: all } of edits) {
    if (from) result = all ? result.split(from).join(to) : result.replace(from, () => to);
  }
  return result;
}

/** @returns {string|null} reason to block the spec-creator's write, or null */
export function checkSpecWrite(input, root, settings, read = readFile) {
  const target = targetOf(input);
  const path = toRepoPath(target, root);
  if (input.tool_name === 'NotebookEdit' || !specNumber(path, settings.specs)) {
    return `${path ?? target}: write only specs named ${settings.specs.map((folder) => `${folder}/SPEC-NN-<slug>.md`).join(' or ')}; put anything else in your report`;
  }
  const current = read(resolve(root, target));
  if (current !== null && specStatus(current) !== 'draft') {
    return `${path} isn't a draft. Write a new spec with "Supersedes: ${path}"`;
  }
  const { content, edits } = input.tool_input;
  const result = input.tool_name === 'Write' ? String(content ?? '') : applyEdits(current ?? '', edits ?? [input.tool_input]);
  const statuses = [...result.matchAll(/^Status:[ \t]*(.*)$/gim)].map((m) => m[1].trim());
  return statuses.length === 1 && statuses[0] === 'draft' ? null : `${path}: it must have one status line, "Status: draft". The user approves it`;
}
const readFile = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : null);

/** @returns {string|null} reason to block the call, or null */
export function check(input, root, settings) {
  switch (String(input.agent_type).slice(PLUGIN.length)) {
    case 'spec-creator':
      return WRITE_TOOLS.includes(input.tool_name) ? checkSpecWrite(input, root, settings) : checkCall(input);
    case 'implementation-planner':
      return checkCall(input);
    case 'plan-verifier':
      return checkCall(input, projectChecks(settings, ['typecheck', 'lint', 'test']));
    case 'implementer':
      return checkImplementer(input, root, settings);
    default:
      return null;
  }
}

function main() {
  const raw = readFileSync(0, 'utf8');
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(raw.includes(`"${PLUGIN}`) ? 2 : 0);
  }
  if (!String(input.agent_type ?? '').startsWith(PLUGIN)) process.exit(0);
  const root = projectRoot(input);
  const reason = check(input, root, loadSettings(root));
  if (!reason) process.exit(0);
  process.stderr.write(`Blocked for ${input.agent_type}: ${reason}.\nDon't look for a way around this. If the task needs it, say so in your report.\n`);
  process.exit(2);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
