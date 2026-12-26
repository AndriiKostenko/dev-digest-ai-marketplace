#!/usr/bin/env node
// Checks a saved Development Plan before any agent runs, with the same rules as the planner's report check.
//
//   node preflight.mjs <plan file> [--start]
//
// Prints what the run needs to know. With --start and a valid plan, it also creates the run folder,
// .sdd/runs/<run id>/, which Git ignores. An existing run is kept. Exit codes: 0 valid, 1 problems, 2 wrong usage.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { checkPlan, planBatches, planSpecs, planSteps, recommendedMode } from '../../../scripts/lib/plan.mjs';
import { loadSettings, projectRoot, toRepoPath } from '../../../scripts/lib/project.mjs';
import { criteria, fileLoader } from '../../../scripts/lib/spec.mjs';

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith('--'));
const root = projectRoot({ cwd: process.cwd() });
const path = file ? toRepoPath(resolve(file), root) : null;
if (!path || !existsSync(join(root, path))) {
  console.error('Usage: preflight.mjs <plan file in this project> [--start]');
  process.exit(2);
}

const load = fileLoader(root);
const settings = loadSettings(root);
const plan = readFileSync(join(root, path), 'utf8');
const problems = checkPlan(plan, load);

console.log(`Plan: ${path}`);
for (const spec of planSpecs(plan).paths) console.log(`Spec: ${spec} (${criteria(load(spec) ?? '').length} acceptance criteria)`);
if (planSpecs(plan).technical) console.log('Spec: none, a technical change');
console.log(`Steps: ${planSteps(plan).map((step) => step.id).join(', ') || 'none'}`);
const batches = planBatches(plan);
for (const batch of batches) {
  const after = batch.after.length ? `, after ${batch.after.join(', ')}` : '';
  const parallel = batch.parallel.length ? `, parallel with ${batch.parallel.join(', ')}` : '';
  console.log(`Batch ${batch.id}: ${batch.steps.join(', ')}${after}${parallel}`);
}
if (!batches.length) console.log('Batches: none, so one implementer run does every step');
console.log(`Recommended mode: ${recommendedMode(plan) ?? 'unknown'}`);
console.log(`Base: ${settings.base}`);
for (const [name, pkg] of Object.entries(settings.packages)) {
  const checks = ['typecheck', 'lint', 'test'].map((kind) => `${kind}: ${pkg?.[kind] || 'not configured'}`);
  console.log(`Package ${name} (${pkg?.path ?? '.'}): ${checks.join(' · ')}`);
}
if (!Object.keys(settings.packages).length) console.log('Checks: not configured. Add `packages` to .claude/sdd-engineering.json');

if (problems.length) {
  for (const problem of problems) console.log(`- ${problem}`);
  console.log(`PREFLIGHT: FAIL (${problems.length})`);
  process.exit(1);
}
if (args.includes('--start')) {
  const id = basename(path).replace(/(\.plan)?\.md$/, '');
  const folder = join(root, '.sdd', 'runs', id);
  const isNew = !existsSync(join(folder, 'state.md'));
  mkdirSync(join(folder, 'reports'), { recursive: true });
  writeFileSync(join(root, '.sdd', '.gitignore'), '*\n');
  if (isNew) writeFileSync(join(folder, 'state.md'), state(id));
  console.log(`Run folder: .sdd/runs/${id} (${isNew ? 'new' : 'already exists: resume it or ask the user'})`);
}
console.log('PREFLIGHT: PASS');

function state(id) {
  return `# Run ${id}

Phase: implement
Plan: ${path}
Spec: ${planSpecs(plan).paths.join(', ') || 'none'}
Mode: ${recommendedMode(plan)}
Started: ${new Date().toISOString()}

## Batches
| Batch | Status | Report |
| :- | :- | :- |

## Findings
| ID | Source | Severity | Location | Problem | Status | Attempts |
| :- | :- | :- | :- | :- | :- | :- |

## Decisions

## For the summary
`;
}
