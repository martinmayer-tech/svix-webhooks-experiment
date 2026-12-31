#!/usr/bin/env node
// Brings plan/north-star.md up to date on every setup run (0000105, ADR-0080).
//
// Usage: node north-star-update.mjs [--root dir]
//   1. A file with no "## Next goals" section gets one, with "None.", straight after "## Goal".
//   2. A speed other than fast gets an offer. The speed changes only after a yes typed in a
//      terminal. No flag or variable gives that yes.
//
// The script changes no goal, status, or quality bar text, and no other byte of the file.
// Exit code: 0, also for a missing, linked, or unreadable file, so setup never fails here.

import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const FILE = 'plan/north-star.md';
// latin1 maps each byte to one character, so a read and a write keep every byte.
const ENCODING = 'latin1';
// A byte order mark, as decoded text or as the three bytes latin1 reads.
const BOM = /^(?:\u{FEFF}|\xef\xbb\xbf)/u;

export const linesOf = (text) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
export const bare = (line) => line.replace(/\r?\n$/, '').replace(BOM, '');

// Returns the start and end line numbers of the front matter, or null.
function frontMatter(lines) {
  const fence = /^---[ \t]*$/;
  if (!lines.length || !fence.test(bare(lines[0]))) return null;
  const end = lines.findIndex((line, i) => i > 0 && fence.test(bare(line)));
  return end < 0 ? null : { start: 0, end };
}

// Returns the level 2 headings outside code fences, the line numbers inside fences, and
// whether a fence has no end.
export function outline(lines) {
  const headings = [];
  const code = new Set();
  let fence = null;
  for (let i = (frontMatter(lines)?.end ?? -1) + 1; i < lines.length; i += 1) {
    const line = bare(lines[i]);
    if (fence) {
      code.add(i);
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
      continue;
    }
    const open = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/.exec(line);
    if (open) {
      fence = open[1];
      code.add(i);
    }
    else if (line.startsWith('## ')) headings.push({ index: i, name: line.slice(3).replace(/[ \t]+$/, '') });
  }
  return { headings, code, unclosed: fence !== null };
}

// Returns the text with a "## Next goals" section, the same text when it has one,
// or null when there is no clear place for it.
export function addNextGoals(text) {
  const lines = linesOf(text);
  const { headings, unclosed } = outline(lines);
  if (headings.some((h) => h.name === 'Next goals')) return text;
  const goal = headings.findIndex((h) => h.name === 'Goal');
  if (goal < 0) return null;
  const next = headings[goal + 1];
  // A fence with no end would swallow a section added at the end of the file.
  if (!next && unclosed) return null;

  const eol = lines[headings[goal].index].endsWith('\r\n') || (!text.includes('\n\n') && text.includes('\r\n')) ? '\r\n' : '\n';
  const at = next ? next.index : lines.length;
  const before = lines.slice(0, at).join('');
  const ended = before.endsWith('\n');
  const blank = ended && bare(lines[at - 1]).trim() === '';
  const gap = blank ? '' : ended ? eol : eol + eol;
  const section = `## Next goals${eol}${eol}None.`;
  // At the end of the file, a missing final newline stays missing.
  const tail = next ? eol + eol : ended ? eol : '';
  return before + gap + section + tail + lines.slice(at).join('');
}

// Returns "fast" or "standard", read from the front matter only. The line must have the form
// that run-start.mjs reads.
export function speedOf(text) {
  const lines = linesOf(text);
  const front = frontMatter(lines);
  for (let i = 1; front && i < front.end; i += 1) {
    const m = /^speed:[ \t]*["']?([a-z]+)["']?[ \t]*$/.exec(bare(lines[i]));
    if (m) return m[1] === 'fast' ? 'fast' : 'standard';
  }
  return 'standard';
}

// Returns the text with speed: "fast" in the front matter. Text with no front matter stays.
export function setFast(text) {
  const lines = linesOf(text);
  const front = frontMatter(lines);
  if (!front) return text;
  const value = 'speed: "fast"';
  let found = false;
  for (let i = 1; i < front.end; i += 1) {
    if (!lines[i].startsWith('speed:')) continue;
    lines[i] = value + /\r?\n$/.exec(lines[i])[0];
    found = true;
  }
  if (!found) lines.splice(front.end, 0, value + /\r?\n$/.exec(lines[front.end - 1])[0]);
  return lines.join('');
}

// Asks on the terminal. The end of input counts as no.
function confirm(question) {
  return new Promise((done) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: false });
    let answered = false;
    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      done(/^(y|yes)$/i.test(answer.trim()));
    });
    rl.once('close', () => {
      if (answered) return;
      process.stdout.write('\n');
      done(false);
    });
  });
}

const say = (line) => console.log(`  ${line}`);

async function main(argv) {
  const at = argv.indexOf('--root');
  const path = join(resolve((at >= 0 && argv[at + 1]) || '.'), FILE);

  let text;
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return say(`- ${FILE} is a link, skipped`);
    if (!stat.isFile()) return say(`- ${FILE} is not a file, skipped`);
    text = readFileSync(path, ENCODING);
  } catch (err) {
    return say(err.code === 'ENOENT' ? `- no ${FILE}, skipped` : `! cannot read ${FILE}, skipped`);
  }

  let changed = false;
  const save = (next) => {
    try {
      writeFileSync(path, next, ENCODING);
    } catch {
      say(`! cannot write ${FILE}, so it stays as it was`);
      return false;
    }
    text = next;
    changed = true;
    return true;
  };

  const queued = addNextGoals(text);
  if (queued === null) {
    const hasGoal = outline(linesOf(text)).headings.some((h) => h.name === 'Goal');
    const why = hasGoal ? 'a code fence with no end' : 'no "## Goal" heading';
    say(`! ${FILE} has ${why}, so "## Next goals" was not added`);
  } else if (queued !== text && save(queued)) {
    say(`+ ${FILE}: added "## Next goals"`);
  }

  const offer = speedOf(text) !== 'fast';
  if (offer) {
    const canAsk = process.stdin.isTTY && process.stdout.isTTY && frontMatter(linesOf(text));
    if (!canAsk) {
      say(`The speed is standard. Setup offers fast. To accept, set speed: "fast" in ${FILE}.`);
    } else if (await confirm(`  Set speed to fast in ${FILE}? [y/N] `)) {
      // Read again, so an edit made while the prompt waited stays.
      if (save(setFast(readFileSync(path, ENCODING)))) say(`~ ${FILE}: speed set to fast`);
    } else {
      say('= the speed stays standard');
    }
  }

  if (changed) say(`Commit ${FILE} to keep the change.`);
  else if (!offer && queued !== null) say(`= ${FILE} needs no change`);
}

function isMain() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main(process.argv.slice(2));
