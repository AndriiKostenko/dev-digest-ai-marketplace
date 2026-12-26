// The project's root, settings and paths.
import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { readSettings } from '../shared/readonly-guard.mjs';

const DEFAULTS = {
  specs: ['docs/specs'],
  plans: 'docs/specs/plans',
  base: 'origin/main',
  context: ['CLAUDE.md'],
  retroLedger: 'docs/retro/ledger.md',
  packages: {},
  skills: {},
  protected: [],
};

/** `.claude/sdd-engineering.json` over the defaults. A field of the wrong type is ignored. */
export function loadSettings(root) {
  const settings = { ...DEFAULTS };
  for (const [key, value] of Object.entries(readSettings(root))) {
    const expected = DEFAULTS[key];
    if (expected === undefined || value === null) continue;
    if (Array.isArray(value) === Array.isArray(expected) && typeof value === typeof expected) settings[key] = value;
  }
  settings.specs = settings.specs.map(cleanFolder);
  settings.plans = cleanFolder(settings.plans);
  return settings;
}

/** `./server/` → `server`, `.` → ``. */
export const cleanFolder = (path) => String(path ?? '').replace(/^\.(\/|$)/, '').replace(/\/+$/, '');

/** The checkout that `cwd` is in, so that work in a git worktree isn't checked against the main checkout. */
export function projectRoot(input) {
  const start = input?.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return dir;
    if (dir === dirname(dir)) return process.env.CLAUDE_PROJECT_DIR || start;
  }
}

/** Path relative to the root with symlinks resolved and `/` separators, or null when it is outside the project. */
export function toRepoPath(path, root) {
  if (typeof path !== 'string' || !path) return null;
  const missing = [];
  let head = resolve(root, path);
  for (;;) {
    try {
      lstatSync(head);
      break;
    } catch {
      if (head === dirname(head)) return null;
      missing.unshift(basename(head));
      head = dirname(head);
    }
  }
  try {
    const rel = relative(realpathSync.native(root), join(realpathSync.native(head), ...missing));
    return rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel) ? null : rel.split(sep).join('/');
  } catch {
    return null; // A link that points nowhere.
  }
}

/** Whether a path matches a glob with `**`, `*`, `?` and `{a,b}`. Ignores case, as the default macOS disk does. */
export function matchesGlob(path, glob) {
  let source = '';
  let depth = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (glob.startsWith('**/', i)) {
      source += '(?:.*/)?';
      i += 2;
    } else if (glob.startsWith('**', i)) {
      source += '.*';
      i += 1;
    } else if (c === '*') source += '[^/]*';
    else if (c === '?') source += '[^/]';
    else if (c === '{') {
      source += '(?:';
      depth++;
    } else if (c === '}' && depth) {
      source += ')';
      depth--;
    } else if (c === ',' && depth) source += '|';
    else source += c.replace(/[.+^$()|[\]\\{}]/g, '\\$&');
  }
  try {
    return new RegExp(`^${source}$`, 'i').test(path);
  } catch {
    return false; // Unbalanced braces.
  }
}

export const matchesAny = (path, globs) => globs.some((glob) => matchesGlob(path, cleanFolder(glob)));

/** Whether a path is inside a folder. '' is the whole project. */
export const isInside = (path, folder) => !folder || path.toLowerCase().startsWith(`${folder.toLowerCase()}/`);
