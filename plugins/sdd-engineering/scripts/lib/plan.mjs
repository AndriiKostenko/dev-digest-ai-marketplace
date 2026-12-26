// Reads and checks Development Plans.
import { cells, section, tableRows } from '../shared/report.mjs';
import { criteria, markers, specKey, specStatus } from './spec.mjs';

export const LOCATION = /[\w./@[\]()-]+\.[A-Za-z]{1,6}:\d+/;
const MAX_UNBATCHED_STEPS = 3;

/** The plan's `Spec:` line: the paths it names, and whether it says that the change is technical. */
export function planSpecs(plan) {
  const line = String(plan).match(/^\s*\**Spec\**:\**[ \t]*(.*)$/im)?.[1].split(' · ')[0] ?? '';
  const paths = [...new Set([...line.matchAll(/[\w./-]+\.md\b/g)].map((m) => m[0].replace(/^\.\//, '')))];
  return { paths, technical: !paths.length && /^\W*none\b.*\btechnical\b/i.test(line) };
}

/** Steps `**S1 …**` as [{ id, title, body }]. */
export function planSteps(plan) {
  const steps = [];
  let current = null;
  for (const line of String(plan).split('\n')) {
    const step = line.match(/^\s*\**S(\d+)\b(?!\s*\|)(.*)/);
    if (step && line.trim().startsWith('**')) steps.push((current = { id: `S${step[1]}`, title: step[2], body: '' }));
    else if (/^#{2,3}\s/.test(line)) current = null;
    else if (current) current.body += `${line}\n`;
  }
  return steps;
}
/** A step's field, with the lines below it that are indented more, such as a nested list. */
const field = (step, name) =>
  step.body.match(new RegExp(`^([ \\t]*)[-*][ \\t]*\\**${name}\\**:\\**[ \\t]*(.*(?:\\n\\1[ \\t]+\\S.*)*)`, 'im'))?.[2] ?? '';

/** Rows of "Execution batches" as [{ id, steps, packages, after, parallel }]. */
export function planBatches(plan) {
  const list = (text, pattern) => (String(text ?? '').match(pattern) ?? []).map((id) => id.toUpperCase());
  return tableRows(section(plan, 'Execution batches'))
    .filter((row) => /^B\d+$/i.test(row.batch ?? ''))
    .map((row) => ({
      id: row.batch.toUpperCase(),
      steps: list(row.steps, /\bS\d+\b/gi),
      packages: String(row.packages ?? '').split(',').map((name) => name.trim()).filter((name) => /\w/.test(name)),
      after: list(row.after, /\bB\d+\b/gi),
      parallel: list(row['parallel with'], /\bB\d+\b/gi),
    }));
}

/** The first question for the user, as text. */
function firstQuestion(plan) {
  const lines = section(plan, 'Questions for the user').split('\n');
  const isItem = (line) => /^\s{0,2}(?:\d+[.)]\s|[-*]?\s*\**Q\d+\b)/.test(line);
  const start = lines.findIndex(isItem);
  if (start < 0) return '';
  const end = lines.findIndex((line, i) => i > start && isItem(line));
  return lines.slice(start, end < 0 ? undefined : end).join('\n');
}

/** The execution mode that the plan recommends: 'single', 'multi' or null. */
export function recommendedMode(plan) {
  const option = firstQuestion(plan).split(/(?=\b[a-d]\)\s)/).find((text) => /\(Recommended\b/i.test(text)) ?? '';
  return option.match(/\b(single|multi)[\s-]*agent/i)?.[1].toLowerCase() ?? null;
}

/**
 * The criteria that a plan must cover, as a Map from `AC-1` (or `SPEC-7/AC-1` with several specs) to its Verify kinds.
 * Without the ones on a `Deferred:` line.
 */
export function planCriteria(plan, load) {
  const { paths } = planSpecs(plan);
  const found = new Map();
  for (const path of paths) {
    for (const { n, kinds } of criteria(load(path) ?? '')) found.set(paths.length > 1 ? `${pathKey(path)}/AC-${n}` : `AC-${n}`, kinds);
  }
  for (const line of String(plan).matchAll(/^\W*Deferred\**:.*$/gim)) for (const id of criterionIds(line[0])) found.delete(id);
  return found;
}
const pathKey = (path) => specKey(path.split('/').at(-1));

/** Criterion IDs in a text, normalized: `SPEC-07/AC-01` → `SPEC-7/AC-1`. */
export const criterionIds = (text) =>
  [...String(text).matchAll(/(?:(SPEC-\d+)\/)?AC-(\d+)\b/gi)].map((m) => `${m[1] ? `${specKey(m[1])}/` : ''}AC-${Number(m[2])}`);

/**
 * @param {string} plan
 * @param {(path: string) => string | null} load reads a file of the project
 * @returns {string[]} problems
 */
export function checkPlan(plan, load) {
  if (!/^#{1,3}\s*Development Plan\b/im.test(plan)) return ['There is no "## Development Plan" heading.'];
  return [...checkSpecs(plan, load), ...checkSteps(plan, load), ...checkBatches(plan), ...checkMode(plan)];
}

function checkSpecs(plan, load) {
  const { paths, technical } = planSpecs(plan);
  if (!paths.length && !technical) {
    return ['The "Spec:" line must name an approved spec, or say "none: technical (<reason>)" when no behavior changes.'];
  }
  const problems = [];
  for (const path of paths) {
    const spec = load(path);
    if (spec === null) {
      problems.push(`${path} doesn't exist.`);
      continue;
    }
    const why = [];
    if (!/^(approved|implemented)\b/.test(specStatus(spec) ?? '')) why.push(`its status is "${specStatus(spec) ?? 'missing'}", not approved`);
    if (markers(spec).length) why.push(`it has ${markers(spec).length} [NEEDS CLARIFICATION] marker(s)`);
    if (!criteria(spec).length) why.push('it has no numbered acceptance criteria');
    if (why.length) problems.push(`${path} can't be planned: ${why.join(', ')}. Return "## Spec needed" instead of a plan.`);
  }
  return problems;
}

function checkSteps(plan, load) {
  const problems = [];
  const steps = planSteps(plan);
  if (!steps.length) return ['There are no steps. Write them as "**S1 [package] <title>**".'];
  const wanted = planCriteria(plan, load);
  const { technical } = planSpecs(plan);
  const covered = new Set();
  for (const step of steps) {
    const covers = field(step, 'Covers');
    const ids = criterionIds(covers);
    if (!ids.length && !/^technical\b\W*\w/i.test(covers)) problems.push(`${step.id}: add "- Covers: AC-1, …", or "- Covers: technical: <reason>".`);
    for (const id of ids) {
      if (technical || !wanted.has(id)) problems.push(`${step.id}: ${id} isn't a criterion of the plan's spec, or it is deferred.`);
      covered.add(id);
    }
    for (const name of ['Files', 'Acceptance', 'Verify']) if (!field(step, name)) problems.push(`${step.id}: add "- ${name}: …".`);
    if (/\bmodify\b/i.test(field(step, 'Files')) && !LOCATION.test(field(step, 'Anchors'))) {
      problems.push(`${step.id}: it changes existing files, so add "- Anchors:" with a path:line.`);
    }
  }
  const uncovered = [...wanted.keys()].filter((id) => !covered.has(id));
  if (uncovered.length) problems.push(`No step covers ${uncovered.join(', ')}. Cover them, or add "Deferred: AC-n: <reason>".`);
  return problems;
}

function checkBatches(plan) {
  const steps = planSteps(plan).map((step) => step.id);
  const batches = planBatches(plan);
  if (!batches.length) {
    return steps.length > MAX_UNBATCHED_STEPS ? [`The plan has ${steps.length} steps. Split them in "### Execution batches".`] : [];
  }
  const problems = [];
  for (const step of steps) {
    const count = batches.filter((batch) => batch.steps.includes(step)).length;
    if (count !== 1) problems.push(`${step} is in ${count} batches. Put each step in exactly one.`);
  }
  for (const batch of batches) {
    for (const other of batches.filter((b) => b.id > batch.id && (batch.parallel.includes(b.id) || b.parallel.includes(batch.id)))) {
      const shared = batch.packages.filter((name) => other.packages.includes(name));
      if (shared.length) problems.push(`${batch.id} and ${other.id} run in parallel but both change ${shared.join(', ')}.`);
    }
  }
  return problems;
}

function checkMode(plan) {
  const question = firstQuestion(plan);
  const valid = /execution mode/i.test(question) && /single[\s-]*agent/i.test(question) && /multi[\s-]*agent/i.test(question);
  return valid && recommendedMode(plan)
    ? []
    : ['The first of "### Questions for the user" must be the execution mode, with the options "Single agent" and "Multi-agent", and one marked "(Recommended)".'];
}

/** Rows of a verification matrix as [{ id, method, verdict, evidence }]. Evidence keeps its backticks. */
export function matrixRows(report) {
  const lines = section(report, 'Matrix').split('\n').filter((line) => /^\s*\|/.test(line));
  const header = cells(lines[0] ?? '').map((name) => name.toLowerCase());
  const at = (line, name, raw) => {
    const row = raw ? line.trim().replace(/^\|/, '').split(/(?<!\\)\|/) : cells(line);
    return (row[header.indexOf(name)] ?? '').trim();
  };
  return lines.slice(2).map((line) => ({
    id: criterionIds(at(line, 'id'))[0] ?? at(line, 'id').toUpperCase(),
    method: at(line, 'method'),
    verdict: at(line, 'verdict'),
    evidence: at(line, 'evidence', true),
  }));
}
