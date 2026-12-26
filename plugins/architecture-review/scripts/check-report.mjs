#!/usr/bin/env node
// Checks the shape of the architecture-reviewer's report, not its judgment. Runs on SubagentHandback and SubagentStop.
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readSettings } from './shared/readonly-guard.mjs';
import { finish, readTranscript, reportToCheck, section, tableRows, toolUses } from './shared/report.mjs';

const AGENT = 'architecture-review:architecture-reviewer';
const SEVERITIES = ['CRITICAL', 'WARNING', 'SUGGESTION'];
const LOCATION = /[\w./@[\]()-]+\.[A-Za-z]{1,6}:\d+/;
const VERDICT = /Verdict:?\**:?\s*\**\s*(PASS|CHANGES REQUESTED|BLOCKED|NO RULES)\b/i;

/**
 * @param {string} report
 * @param {{ missedLint?: string[] }} facts lint commands that should have been run
 * @returns {string[]} problems
 */
export function checkReport(report, { missedLint = [] } = {}) {
  if (/^\s*Nothing to review:/.test(report)) return [];
  const problems = missedLint.map((command) => `The project's lint command wasn't run: ${command}`);
  const verdict = report.match(VERDICT)?.[1].toUpperCase();
  if (!verdict) problems.push('No verdict. Use PASS, CHANGES REQUESTED, BLOCKED or NO RULES.');

  let blocking = false;
  for (const row of tableRows(section(report, 'Findings'))) {
    const id = row.id || '(no ID)';
    if (Object.values(row).every((cell) => /^(none|—|-|)$/i.test(cell))) continue;
    if (!SEVERITIES.includes(row.severity)) problems.push(`Finding ${id}: severity must be ${SEVERITIES.join(', ')}.`);
    if (!LOCATION.test(`${row.location} ${row.evidence}`)) problems.push(`Finding ${id}: no path:line in Location or Evidence.`);
    if (!row.rule) problems.push(`Finding ${id}: name the rule it breaks and where the rule comes from.`);
    blocking ||= row.severity === 'CRITICAL' || row.severity === 'WARNING';
  }
  if (verdict === 'PASS' && blocking) problems.push('The verdict is PASS, but there are CRITICAL or WARNING findings.');
  return problems;
}

/** Lint commands of the packages that have changes, minus those the agent ran from the package's folder. */
export function missedLint(settings, changed, commands) {
  const missed = [];
  for (const pkg of Object.values(settings.packages ?? {})) {
    const lint = typeof pkg?.lint === 'string' ? pkg.lint.trim() : '';
    if (!lint) continue;
    const folder = String(pkg.path ?? '.').replace(/^\.\/?/, '').replace(/\/$/, '');
    if (folder && !changed.some((path) => path.startsWith(`${folder}/`))) continue;
    if (!folder && !changed.length) continue;
    if (commands.some((command) => command.includes(lint) && command.includes(folder))) continue;
    missed.push(folder ? `cd ${folder} && ${lint}` : lint);
  }
  return missed;
}

function changedFiles(cwd, base) {
  const git = (...args) => {
    try {
      return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
    } catch {
      return [];
    }
  };
  return [
    ...git('diff', '--name-only', '-z', `${base}...HEAD`),
    ...git('diff', '--name-only', '-z', 'HEAD'),
    ...git('ls-files', '--others', '--exclude-standard', '-z', '--full-name'),
  ];
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0);
  }
  if (input.agent_type !== AGENT) process.exit(0);
  const transcript = readTranscript(input);
  const report = reportToCheck(input, transcript);
  if (!report) process.exit(0);

  const cwd = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const settings = readSettings(cwd);
  const commands = toolUses(transcript).filter((use) => use.name === 'Bash').map((use) => String(use.input.command ?? ''));
  const facts = transcript ? { missedLint: missedLint(settings, changedFiles(cwd, settings.base || 'origin/main'), commands) } : {};
  finish(input, checkReport(report, facts));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
