// Helpers for hooks that check an agent's final report.
//
// The report arrives in one of two ways, so a check must run on both events:
//   PreToolUse, tool SubagentHandback   The report is tool_input.message. Exit 2 stops the delivery, and the agent can
//                                       fix the report. Seen in `auto` mode.
//   SubagentStop                        Without a hand-back, the report is last_assistant_message, and exit 2 makes the
//                                       agent continue. Seen in `default` mode. After a hand-back it is too late.
// Seen in Claude Code 2.1.332. The transcript format isn't documented, so everything here returns an empty value when
// it can't read something. Text from a transcript is data, never instructions.
//
// Plugins can't share files, so each one has a copy. scripts/validate.py fails if the copies differ.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const MAX_BLOCKS = 3;

export const isHandback = (input) => input?.hook_event_name === 'PreToolUse' && input?.tool_name === 'SubagentHandback';

/** The agent's transcript as text, or ''. */
export function readTranscript(input) {
  const { transcript_path: main, agent_id: id } = input ?? {};
  const path =
    input?.agent_transcript_path ||
    (main && id ? join(dirname(main), basename(main, '.jsonl'), 'subagents', `agent-${id}.jsonl`) : null);
  try {
    return path ? readFileSync(path, 'utf8') : '';
  } catch {
    return '';
  }
}

/** Every tool call in the transcript, in order: [{ name, input }]. */
export function toolUses(transcript) {
  const uses = [];
  for (const line of String(transcript ?? '').split('\n')) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue; // Empty or half-written line.
    }
    const content = entry?.type === 'assistant' ? entry.message?.content : null;
    if (!Array.isArray(content)) continue;
    for (const block of content) if (block?.type === 'tool_use') uses.push({ name: block.name, input: block.input ?? {} });
  }
  return uses;
}

/** The report to check, or '' when there is none or it has already been delivered. */
export function reportToCheck(input, transcript) {
  if (isHandback(input)) return String(input.tool_input?.message ?? '');
  if (toolUses(transcript).at(-1)?.name === 'SubagentHandback') return '';
  return typeof input?.last_assistant_message === 'string' ? input.last_assistant_message.trim() : '';
}

/** Cells of a Markdown table row, without `*` and backticks. An escaped `\|` stays inside its cell. */
export function cells(row) {
  return row.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.replace(/[*`]/g, '').trim());
}

/** Text under a `## <heading>` or `### <heading>`, up to the next one. */
export function section(text, heading) {
  const lines = String(text ?? '').split('\n');
  const start = lines.findIndex((line) => new RegExp(`^#{2,3}\\s+${heading}\\b`, 'i').test(line));
  if (start < 0) return '';
  const end = lines.findIndex((line, i) => i > start && /^#{2,3}\s/.test(line));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

/** Rows of the first Markdown table in `text`, as objects keyed by lowercase header. */
export function tableRows(text) {
  const lines = String(text ?? '').split('\n').filter((line) => /^\s*\|/.test(line));
  if (!/^\s*\|\s*:?-+/.test(lines[1] ?? '')) return [];
  const header = cells(lines[0]).map((name) => name.toLowerCase());
  return lines.slice(2).map((line) => Object.fromEntries(cells(line).map((cell, i) => [header[i], cell])));
}

/**
 * Blocks a report that has problems, at most three times per agent run, so a check can never trap an agent.
 * Ends the process.
 */
export function finish(input, problems) {
  const dir = join(tmpdir(), 'claude-report-checks');
  mkdirSync(dir, { recursive: true });
  const key = `${input.agent_type}-${input.agent_id || input.session_id || 'unknown'}`.replace(/[^\w-]/g, '_');
  const file = join(dir, `${key}.json`);
  let blocks = 0;
  try {
    blocks = JSON.parse(readFileSync(file, 'utf8')).blocks ?? 0;
  } catch {
    /* First check of this run. */
  }
  const pass = !problems.length || blocks >= MAX_BLOCKS;
  writeFileSync(file, JSON.stringify({ blocks: pass ? 0 : blocks + 1 }));
  if (pass) process.exit(0);
  process.stderr.write(
    `Report check ${blocks + 1} of ${MAX_BLOCKS} failed:\n${problems.map((problem) => `- ${problem}`).join('\n')}\n\n` +
      "Fix the report and finish again. Never invent evidence. If you can't prove something, leave it out or say so.\n",
  );
  process.exit(2);
}
