// Reads and checks specs: `<specs folder>/SPEC-NN-<slug>.md`.
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const FILE = /^SPEC-(\d{2,})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/i;
const SECTIONS = [
  'Problem and user',
  'Goals and non-goals',
  'User stories',
  'Requirements',
  'Acceptance criteria',
  'Edge cases',
  'Design review',
  'Non-functional requirements',
  'Inputs and trust',
  'Decisions',
  'Open questions',
];
const VERIFY_KINDS = ['unit', 'integration', 'e2e', 'manual'];
// Words that can't be tested. Matched as whole words, outside inline code.
const VAGUE = [
  'fast', 'quick', 'quickly', 'properly', 'correctly', 'appropriate', 'appropriately', 'user-friendly', 'intuitive',
  'easy', 'easily', 'simple', 'simply', 'robust', 'efficient', 'efficiently', 'seamless', 'seamlessly', 'reasonable',
  'adequate', 'optimal', 'flexible', 'etc', 'should', 'as needed', 'if possible', 'and/or', 'usually', 'generally',
];

/** The number in a spec's path, such as '07', or null when the path isn't a spec in one of the folders. */
export function specNumber(path, folders) {
  if (!path) return null;
  const inFolder = folders.some((folder) => folder.toLowerCase() === cleanDir(posix.dirname(path)).toLowerCase());
  return inFolder ? (posix.basename(path).match(FILE)?.[1] ?? null) : null;
}
const cleanDir = (dir) => (dir === '.' ? '' : dir);

/** `SPEC-7` for 'SPEC-07', '7' or a spec's path. */
export const specKey = (text) => `SPEC-${Number(String(text).match(/(?:SPEC-)?(\d+)/i)?.[1] ?? 0)}`;

/** The value of the `Status:` line in lowercase, or null. */
export const specStatus = (text) => String(text ?? '').match(/^Status:[ \t]*(.*)$/im)?.[1].trim().toLowerCase() ?? null;

const withoutCode = (text) => String(text).replace(/`[^`\n]*`/g, '`…`');
const MARKER = /\[NEEDS CLARIFICATION\b([^\]]*)\]/gi;

/** Gaps marked `[NEEDS CLARIFICATION: Q1: …]`, as [{ text, question }]. */
export const markers = (text) =>
  [...withoutCode(text).matchAll(MARKER)].map((m) => ({ text: m[0], question: m[1].match(/\bQ\d+\b/i)?.[0].toUpperCase() }));

/** `## ` sections, in order, as [{ title, body }]. */
function sections(text) {
  const found = [];
  let fenced = false;
  for (const line of String(text).split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const title = !fenced && line.match(/^##\s+(.+?)\s*$/)?.[1];
    if (title) found.push({ title, body: '' });
    else if (found.length) found.at(-1).body += `${line}\n`;
  }
  return found;
}
const body = (text, title) => sections(text).find((s) => s.title.toLowerCase().startsWith(title.toLowerCase()))?.body ?? '';

/** Numbered bullets of a section, `- **<prefix>1** …` with their indented lines, as [{ n, raw }]. */
function numbered(text, title, prefix) {
  const items = [];
  const bullet = new RegExp(`^\\s*[-*]\\s+\\*\\*${prefix}(\\d+)[.:]?\\*\\*\\s*[:.–—-]?\\s*(.*)$`);
  for (const line of body(text, title).split('\n')) {
    const item = line.match(bullet);
    if (item) items.push({ n: Number(item[1]), raw: item[2].trim() });
    else if (items.length && /^\s+\S/.test(line)) items.at(-1).raw += ` ${line.trim()}`;
  }
  return items;
}

/** Requirements as [{ n, priority, covers }]. `priority` is 'must', 'optional' or undefined, `covers` has criterion numbers. */
export const requirements = (text) =>
  numbered(text, 'Requirements', 'R').map(({ n, raw }) => ({
    n,
    priority: raw.match(/^\[(must|optional)\]/i)?.[1].toLowerCase(),
    covers: [...(raw.match(/\bCovered by\b(.*)$/i)?.[1] ?? '').matchAll(/\bAC-(\d+)\b/g)].map((m) => Number(m[1])),
  }));

/** Acceptance criteria as [{ n, text, kinds, tag }]. `tag` is false without a valid `[Verify: …]` at the end. */
export function criteria(text) {
  return numbered(text, 'Acceptance criteria', 'AC-').map(({ n, raw }) => {
    const tag = raw.match(/\s*\[Verify:\s*([^\]]*)\]\s*$/i);
    const kinds = (tag?.[1] ?? '').split(',').map((kind) => kind.trim().toLowerCase()).filter(Boolean);
    return {
      n,
      text: tag ? raw.slice(0, tag.index) : raw,
      kinds,
      tag: kinds.length > 0 && kinds.every((kind) => VERIFY_KINDS.includes(kind)),
    };
  });
}

/** Why a criterion isn't in an EARS pattern, or null. */
export function earsProblem(criterion) {
  const text = withoutCode(criterion).replace(MARKER, '…').trim();
  if (!/\bshall\b/.test(text)) return 'has no "shall"';
  if (/^The\s.+?\sshall\b/.test(text)) return null;
  const match = text.match(/^(?:(?:WHILE|WHERE)\s[^,]+,\s+)?(WHEN|WHILE|WHERE|IF)\s.+?,\s+(THEN\s+)?the\s.+?\sshall\b/);
  if (!match) return 'must start with "The <system> shall", or WHEN, WHILE, WHERE or IF in capitals, then "the <system> shall"';
  if ((match[1] === 'IF') !== Boolean(match[2])) return 'must use THEN with IF, and only with IF';
  return null;
}

export function vagueWords(criterion) {
  const text = withoutCode(criterion).replace(MARKER, '…').toLowerCase();
  return VAGUE.filter((word) => new RegExp(`(^|[^\\w-])${word}(?=$|[^\\w-])`).test(text));
}

/**
 * Checks a draft spec.
 * @param {string} text
 * @param {string} path relative to the project's root
 * @param {{ folders: string[], others: string[], exists: (path: string) => boolean }} project `others` are the paths of
 *   all other specs
 * @returns {string[]} problems
 */
export function checkSpec(text, path, { folders, others, exists }) {
  const problems = [];
  const number = specNumber(path, folders);
  if (!/^# Spec: \S/m.test(text)) problems.push('The title must be "# Spec: <feature>".');
  const id = text.match(/^Spec ID:[ \t]*(\S*)/m)?.[1];
  if (id !== `SPEC-${number}`) problems.push(`The "Spec ID:" line must say SPEC-${number}, like the file name.`);
  const taken = others.find((other) => specKey(posix.basename(other)) === specKey(number));
  if (taken) problems.push(`SPEC-${number} is taken by ${taken}. Use the next free number.`);
  if (specStatus(text) !== 'draft') problems.push('The status must be "Status: draft".');

  const supersedes = text.match(/^Supersedes:[ \t]*(.*)$/m)?.[1].trim();
  if (!supersedes) problems.push('Add a "Supersedes:" line with a path, or "none".');
  else if (!/^none$/i.test(supersedes)) {
    const target = supersedes.match(/[\w./-]+\.md/)?.[0];
    if (!target || !exists(target)) problems.push(`"Supersedes: ${supersedes}" must be the path of an existing spec, or "none".`);
  }

  const titles = sections(text).map((s) => s.title);
  const missing = SECTIONS.filter((title) => !titles.includes(title));
  if (missing.length) problems.push(`Missing sections: ${missing.join(', ')}.`);
  for (const { title, body: content } of sections(text)) {
    if (SECTIONS.includes(title) && !content.trim()) problems.push(`"${title}" is empty. Write "None." if that is the answer.`);
  }

  const items = criteria(text);
  if (!items.length) problems.push('There are no acceptance criteria. Write them as "- **AC-1** WHEN …, the <system> shall …".');
  items.forEach((item, i) => {
    if (item.n !== i + 1) problems.push(`AC-${item.n}: number the criteria 1, 2, 3 without gaps. Expected AC-${i + 1}.`);
    if (!item.tag) problems.push(`AC-${item.n}: end with [Verify: …], using ${VERIFY_KINDS.join(', ')}.`);
    const ears = earsProblem(item.text);
    if (ears) problems.push(`AC-${item.n} ${ears}.`);
    const vague = vagueWords(item.text);
    if (vague.length) problems.push(`AC-${item.n}: replace vague wording (${vague.join(', ')}) with a condition that can be measured.`);
  });

  const needs = requirements(text);
  if (!needs.length && titles.includes('Requirements')) {
    problems.push('There are no requirements. Write each one as "- **R1** [must] <requirement>. Covered by: AC-1".');
  }
  needs.forEach(({ n, priority, covers }, i) => {
    if (n !== i + 1) problems.push(`R${n}: number the requirements 1, 2, 3 without gaps. Expected R${i + 1}.`);
    if (!priority) problems.push(`R${n}: start with [must] or [optional].`);
    if (priority === 'must' && !covers.length) {
      problems.push(`R${n} is mandatory but has no acceptance criterion. Write one and end the line with "Covered by: AC-n".`);
    }
    const unknown = covers.filter((ac) => !items.some((item) => item.n === ac));
    if (unknown.length) problems.push(`R${n}: there is no ${unknown.map((ac) => `AC-${ac}`).join(', ')}.`);
  });

  const questions = [...body(text, 'Open questions').matchAll(/^\s*[-*]\s+\*\*(Q\d+)\b/gim)].map((m) => m[1].toUpperCase());
  for (const marker of markers(text)) {
    if (!marker.question || !questions.includes(marker.question)) {
      problems.push(`${marker.text.slice(0, 60)}: name a question that is listed in "Open questions".`);
    }
  }
  return problems;
}

/** Reads a file by its path relative to the root. Returns null when it doesn't exist. */
export const fileLoader = (root) => (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null);
