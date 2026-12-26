#!/usr/bin/env node
// Checks the reports of this plugin's agents before the main session gets them. Runs on SubagentHandback and
// SubagentStop. It checks the shape and the evidence, not the judgment.
//
// It never runs the project's commands. A hook runs without a permission prompt, so a command from a repository's
// settings file must not start here. It only checks in the transcript that the agent ran them.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkPlan, LOCATION, matrixRows, planCriteria, planSteps } from './lib/plan.mjs';
import { cleanFolder, isInside, loadSettings, matchesAny, projectRoot, toRepoPath } from './lib/project.mjs';
import { checkSpec, fileLoader, specNumber } from './lib/spec.mjs';
import { finish, readTranscript, reportToCheck, section, toolUses } from './shared/report.mjs';

const PLUGIN = 'sdd-engineering:';
const WRITE_TOOLS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit'];
const FINAL_VERDICTS = ['Met', 'Partially met', 'Not met', 'Not verifiable', 'Needs runtime'];
const GAP_VERDICTS = ['Implemented', 'Missing', 'Contradicts', 'Not verifiable'];

/** Tool calls with the repo path of each written file. */
const calls = (transcript, root) =>
  toolUses(transcript).map(({ name, input }) => ({
    name,
    input,
    wrote: WRITE_TOOLS.includes(name) ? toRepoPath(input.file_path ?? input.notebook_path, root) : null,
  }));

/** The request that the agent was started with, or ''. */
export function brief(transcript) {
  for (const line of String(transcript).split('\n')) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const content = entry?.type === 'user' ? entry.message?.content : null;
    const text = Array.isArray(content) ? content.map((block) => block?.text ?? '').join('\n') : content;
    if (typeof text === 'string' && text.trim()) return text;
  }
  return '';
}

/** The plan that a brief names on its `Plan:` line, or the brief itself when it has the plan's text. */
export function planFrom(text, load) {
  if (planSteps(text).length) return text;
  const path = text.match(/^\W*Plan\**:\**\s*`?([^`\n]+?\.md)\b/im)?.[1];
  return (path && load(path)) || '';
}

export function checkSpecReport(report, written, checkFile) {
  const state = report.match(/\*\*State:?\**:?\s*\**\s*(CLARIFICATION NEEDED|BLOCKING QUESTIONS|DRAFT READY)/i)?.[1].toUpperCase();
  if (!state) return ['Add "**State:**" with CLARIFICATION NEEDED, BLOCKING QUESTIONS or DRAFT READY.'];
  const problems = written.flatMap((path) => checkFile(path).map((problem) => `${path}: ${problem}`));
  if (state === 'DRAFT READY') {
    if (!written.length) problems.push('The state is DRAFT READY, but you wrote no spec.');
    for (const path of written) if (!report.includes(path)) problems.push(`Name ${path} in the report.`);
  } else if (!/\*\*Q\d+\b/.test(section(report, 'Questions for the user'))) {
    problems.push(`The state is ${state}, so "### Questions for the user" needs at least one "**Q1 …**".`);
  }
  return problems;
}

export function checkVerifierReport(report, plan, isGap, load) {
  if (/^\W*Clarification needed\b/i.test(report)) return [];
  const verdicts = isGap ? GAP_VERDICTS : FINAL_VERDICTS;
  const rows = matrixRows(report);
  if (!rows.length) return ['Add "### Matrix" with one row for each plan step and acceptance criterion.'];
  const problems = [];
  const wanted = planCriteria(plan, load);
  const missing = [...wanted.keys(), ...planSteps(plan).map((step) => step.id)].filter((id) => !rows.some((row) => row.id === id));
  if (missing.length) problems.push(`The matrix has no row for ${missing.join(', ')}.`);
  for (const { id, method, verdict, evidence } of rows) {
    if (!verdicts.includes(verdict)) problems.push(`${id}: the verdict must be one of ${verdicts.join(', ')}.`);
    if (verdict !== verdicts[0]) continue;
    if (!LOCATION.test(evidence) && !/`[^`]+`/.test(evidence)) problems.push(`${id}: "${verdict}" needs a path:line or a command as evidence.`);
    const tested = (wanted.get(id) ?? []).some((kind) => kind === 'unit' || kind === 'integration');
    if (!isGap && tested && !(/\btest\b/i.test(method) && LOCATION.test(evidence))) {
      problems.push(`${id}: the spec asks for a unit or integration test, so "Met" needs the method Test and the test's path:line. Otherwise use another verdict.`);
    }
  }
  if (!isGap && /\bCOMPLETE\b/.test(report.match(/Overall:.*/i)?.[0].replace(/INCOMPLETE/g, '') ?? '') && rows.some((row) => row.verdict !== 'Met')) {
    problems.push('The result is COMPLETE, but not every item is "Met".');
  }
  return problems;
}

/** Configured checks that didn't run after the last edit of a package, and routed skills that weren't loaded. */
export function missedWork(uses, settings) {
  const problems = [];
  for (const pkg of Object.values(settings.packages)) {
    const folder = cleanFolder(pkg?.path);
    const lastEdit = uses.findLastIndex((use) => use.wrote && isInside(use.wrote, folder) && !/\.(md|txt)$/i.test(use.wrote));
    if (lastEdit < 0) continue;
    const commands = uses.slice(lastEdit).filter((use) => use.name === 'Bash').map((use) => String(use.input.command ?? ''));
    for (const kind of ['typecheck', 'lint', 'test']) {
      const check = typeof pkg[kind] === 'string' ? pkg[kind].trim() : '';
      if (!check || commands.some((command) => command.includes(check) && command.includes(folder))) continue;
      problems.push(`Run this after your last edit and report the result: ${folder ? `cd ${folder} && ` : ''}${check}`);
    }
  }
  const loaded = uses.filter((use) => use.name === 'Skill').map((use) => String(use.input.skill ?? '').replace(/^\//, ''));
  const written = [...new Set(uses.map((use) => use.wrote).filter(Boolean))];
  for (const [skill, globs] of Object.entries(settings.skills)) {
    const files = written.filter((path) => Array.isArray(globs) && matchesAny(path, globs));
    if (files.length && !loaded.includes(skill)) problems.push(`Load the skill ${skill} and check ${files.join(', ')} against it.`);
  }
  return problems;
}

export function checkImplementerReport(report, uses, settings) {
  if (/^#{1,3}\s*Plan issues\b/im.test(report)) return [];
  const status = report.match(/\*\*Status:?\**:?\s*\**\s*(DONE|PARTIAL|BLOCKED)\b/i)?.[1].toUpperCase();
  if (!status) return ['Add "**Status:**" with DONE, PARTIAL or BLOCKED.'];
  return status === 'DONE' ? missedWork(uses, settings) : [];
}

/** Every spec in the working tree and on the tip of every branch, except the ones named. */
function otherSpecs(root, folders, own) {
  const git = (...args) => {
    try {
      return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
    } catch {
      return [];
    }
  };
  const existing = git('ls-files', '--cached', '--others', '--exclude-standard').filter((path) => existsSync(join(root, path)));
  const branches = git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes');
  const committed = branches.flatMap((ref) => git('ls-tree', '-r', '--name-only', ref, '--', ...folders.map((folder) => folder || '.')));
  return [...new Set([...existing, ...committed])].filter((path) => specNumber(path, folders) && !own.includes(path));
}

function problemsIn(input, report, transcript) {
  const root = projectRoot(input);
  const settings = loadSettings(root);
  const load = fileLoader(root);
  const uses = calls(transcript, root);
  switch (input.agent_type.slice(PLUGIN.length)) {
    case 'spec-creator': {
      const written = [...new Set(uses.map((use) => use.wrote))].filter((path) => specNumber(path, settings.specs) && load(path) !== null);
      const project = { folders: settings.specs, others: otherSpecs(root, settings.specs, written), exists: (path) => load(path) !== null };
      return transcript ? checkSpecReport(report, written, (path) => checkSpec(load(path), path, project)) : [];
    }
    case 'implementation-planner':
      return /^#{1,3}\s*Spec needed\b/im.test(report) ? [] : checkPlan(report, load);
    case 'plan-verifier': {
      const request = brief(transcript);
      return checkVerifierReport(report, planFrom(request, load), /^\W*Mode\**:\**\s*gap\b/im.test(request), load);
    }
    case 'implementer':
      return checkImplementerReport(report, uses, settings);
    default:
      return [];
  }
}

function main() {
  let input;
  let problems = [];
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
    if (!String(input.agent_type ?? '').startsWith(PLUGIN)) process.exit(0);
    const transcript = readTranscript(input);
    const report = reportToCheck(input, transcript);
    if (!report) process.exit(0);
    problems = problemsIn(input, report, transcript);
  } catch (error) {
    process.stderr.write(`Report check skipped: ${error.message}\n`);
    process.exit(0); // A bug here must not trap the agent.
  }
  finish(input, problems);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
