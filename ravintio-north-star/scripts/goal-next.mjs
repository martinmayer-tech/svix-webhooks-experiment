#!/usr/bin/env node
// Moves the first queued goal of plan/north-star.md into the goal (0000103, ADR-0079).
//
// Usage: node goal-next.mjs
//   Run from the repo root at the loop end. The script takes the first bullet of
//   "## Next goals", appends it to "## Goal" as "Then: {goal}", and sets the status to active.
//   A bullet runs to the next bullet. The last bullet leaves "None." in its place.
//   A heading or bullet inside a code fence is text. A goal that holds a fence keeps its
//   lines. Every other byte of the file stays, line endings included (ADR-0081).
//
// Exit codes: 0 = moved, 3 = no queued goal and no change, 2 = no readable north star, or a
// code fence with no end. The script never runs a git write.

import { readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { bare, linesOf, outline } from './north-star-update.mjs';

const FILE = 'plan/north-star.md';
// latin1 maps each byte to one character, so a read and a write keep every byte.
const ENCODING = 'latin1';

function refuse(message) {
  process.stderr.write(`goal-next: ${message}\n`);
  process.exit(2);
}

let text;
try {
  if (lstatSync(FILE).isSymbolicLink()) refuse(`${FILE} is a symlink`);
  text = readFileSync(FILE, ENCODING);
} catch {
  refuse(`cannot read ${FILE}`);
}

const lines = linesOf(text);
const { headings, code, unclosed } = outline(lines);
if (unclosed) refuse(`${FILE} has a code fence with no end`);

// Returns the first and last line numbers of a section body, or null.
function section(name) {
  const at = headings.findIndex((h) => h.name === name);
  if (at < 0) return null;
  return { start: headings[at].index + 1, end: headings[at + 1]?.index ?? lines.length };
}

// Returns the text of one bullet. Without a fence, it becomes one line.
function goalText({ start, end }, eol) {
  const body = lines.slice(start, end).map(bare);
  body[0] = body[0].slice(2);
  let fenced = false;
  for (let i = start; i < end; i += 1) fenced ||= code.has(i);
  if (!fenced) return body.map((l) => l.trim()).filter(Boolean).join(' ');
  return body.map((l, i) => (i ? l.replace(/^ {1,2}/, '') : l)).join(eol).trim();
}

const queue = section('Next goals');
const starts = [];
for (let i = queue?.start ?? 0; i < (queue?.end ?? 0); i += 1) {
  if (!code.has(i) && lines[i].startsWith('- ')) starts.push(i);
}
const eol = queue && lines[queue.start - 1].endsWith('\r\n') ? '\r\n' : '\n';
const goals = starts
  .map((start, i) => ({ start, end: starts[i + 1] ?? queue.end }))
  .map((range) => ({ ...range, text: goalText(range, eol) }))
  .filter((g) => g.text && !g.text.includes('{{'));
if (!goals.length) {
  console.log('goal-next: no queued goal');
  process.exit(3);
}
const goal = section('Goal');
if (!goal) refuse(`${FILE} has no "## Goal" section`);
if (goal.start > queue.start) refuse('"## Next goals" must follow "## Goal"');
if (!/^status:/m.test(text)) refuse(`${FILE} has no status`);

const [first, ...rest] = goals;
const join = (from, to) => lines.slice(from, to).join('');
const left = (join(queue.start, first.start) + join(first.end, queue.end)).trim() || 'None.';
const tail = join(queue.end, lines.length);
text = [
  `${join(0, goal.end).trimEnd()}${eol}${eol}Then: ${first.text}${eol}${eol}`,
  join(goal.end, queue.start),
  `${eol}${left}${eol}${tail ? eol + tail : ''}`,
].join('').replace(/^status:[^\r\n]*/m, 'status: "active"');
writeFileSync(FILE, text, ENCODING);
console.log(`goal-next: ${Buffer.from(first.text, ENCODING).toString('utf8').split(/\r?\n/)[0]}`);
console.log(`Queued: ${rest.length}`);
