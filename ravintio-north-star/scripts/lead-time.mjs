#!/usr/bin/env node
// Prints the time from start to merge of each archived run (0000103, ADR-0079).
//
// Usage: node lead-time.mjs [archive-folder] [--since YYYY-MM-DD]
//   The default folder is plan/_archive. The script reads each build-log.md and prints one row
//   per run, oldest first, then the hours from the first start to the last merge.
//   Lead: Pipeline start to the "Merged:" time, or to the P4 End when the log has no such line.
//   Active: the gaps between log times of 30 minutes or less. Idle: the longer gaps.
//   Ship share: the active time inside the P4 block, as a share of all active time.
//
// A run that wrote nothing for over 30 minutes counts as idle, even if a long command ran.
// Exit codes: 0 = printed, 1 = no readable log, 2 = usage error. Writes no file.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const IDLE_MS = 30 * 60000;
const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z/g;

const args = process.argv.slice(2);
let since = '';
const at = args.indexOf('--since');
if (at >= 0) {
  since = args.splice(at, 2)[1] ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) {
    process.stderr.write('lead-time: --since needs a date, YYYY-MM-DD\n');
    process.exit(2);
  }
}
if (args.length > 1 || args[0]?.startsWith('--')) {
  process.stderr.write('lead-time: usage: lead-time.mjs [archive-folder] [--since YYYY-MM-DD]\n');
  process.exit(2);
}
const root = args[0] ?? 'plan/_archive';

const time = (text, re) => {
  const m = re.exec(text);
  return m ? Date.parse(m[1]) : NaN;
};

// Splits the log times between two points into active and idle time.
function split(times, from, to) {
  let active = 0;
  let idle = 0;
  const inside = [...new Set([from, ...times.filter((t) => t > from && t < to), to])].sort((a, b) => a - b);
  for (let i = 1; i < inside.length; i++) {
    const gap = inside[i] - inside[i - 1];
    if (gap > IDLE_MS) idle += gap;
    else active += gap;
  }
  return { active, idle };
}

function readRun(name) {
  let text;
  try { text = readFileSync(join(root, name, 'build-log.md'), 'utf8'); } catch { return null; }
  const start = time(text, /^\| Pipeline start \| `([^`]+)`/m);
  const p4 = text.slice(text.search(/^### P4:/m) >>> 0);
  const ship = time(p4, /^\| Start \| `([^`]+)`/m);
  const merged = time(text, /^- Merged: PR #\d+ \(([^)]+)\)/m);
  const end = Number.isNaN(merged) ? time(p4, /^\| End \| `([^`]+)`/m) : merged;
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  const times = [...text.matchAll(ISO)].map((m) => Date.parse(m[0]));
  const all = split(times, start, end);
  const inShip = ship >= start && ship <= end ? split(times, ship, end).active : 0;
  return { name, start, end, ...all, ship: inShip };
}

let names = [];
try { names = readdirSync(root).filter((n) => n.slice(-10) >= since || /-\d$/.test(n)); } catch { /* reported below */ }
const runs = names.map(readRun)
  .filter((r) => r && new Date(r.start).toISOString().slice(0, 10) >= since)
  .sort((a, b) => a.start - b.start);
if (!runs.length) {
  process.stderr.write(`lead-time: no finished build log in ${root}\n`);
  process.exit(1);
}

const minutes = (ms) => Math.round(ms / 60000);
const hours = (ms) => (ms / 3600000).toFixed(1);
const share = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '-');
const sum = (key) => runs.reduce((total, r) => total + r[key], 0);

console.log('| Run | Lead (min) | Active (min) | Idle (min) | Ship share |');
console.log('|-----|------------|--------------|------------|------------|');
for (const r of runs) {
  console.log(`| ${r.name} | ${minutes(r.end - r.start)} | ${minutes(r.active)} | ${minutes(r.idle)} | ${share(r.ship, r.active)} |`);
}
const last = Math.max(...runs.map((r) => r.end));
console.log(`\nGoal to merge: ${hours(last - runs[0].start)} hours across ${runs.length} runs`);
console.log(`Active: ${hours(sum('active'))} hours. Ship share: ${share(sum('ship'), sum('active'))}`);
