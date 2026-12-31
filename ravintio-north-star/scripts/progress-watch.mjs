#!/usr/bin/env node
// Prints one line per progress event of one feature (0000101, ADR-0077).
//
// Usage: node progress-watch.mjs <feature-id> --repo <owner/repo> --state <file>
//          [--log <build-log>] [--branch <branch>] [--interval-s N] [--timeout-min N] [--once]
//
// Events: a phase that starts in the build log, a pull request of the branch that opens,
// merges, or closes, a push to an open one, and each check that passes or fails.
//
//   --state   Holds what the script reported. The first start prints one line with the
//             current state. A later start with the same file prints new events only.
//   --log     The build log to read (default plan/current/build-log.md). For a feature in a
//             worktree, name the log there.
//   --branch  The feature branch (default feat/<feature-id>). No other branch counts.
//   --once    Polls one time, then exits 0.
//
// The interval defaults to 45 seconds and the time-out to 120 minutes.
// Exit 0 when the pull request merges, 3 on the time-out, and 2 on a bad argument, a state
// file it can't write, or 10 failed API reads in a row. The script calls gh with an argument
// array and never a shell. RAVINTIO_GH names another gh program, for tests. The output never
// holds a pull request title, because that text comes from outside the run.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

function refuse(message) {
  process.stderr.write(`progress-watch: ${message}\n`);
  process.exit(2);
}

const USAGE = "usage: progress-watch.mjs <feature-id> --repo <owner/repo> --state <file> [--log <file>] [--branch <branch>] [--interval-s N] [--timeout-min N] [--once]";
const args = process.argv.slice(2);
const id = args[0] ?? "";
if (!/^\d{7}-[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) refuse(USAGE);
let repo = "";
let stateFile = "";
let logFile = "plan/current/build-log.md";
let branch = `feat/${id}`;
let intervalS = 45;
let timeoutMin = 120;
let once = false;
for (let i = 1; i < args.length; i++) {
  const value = args[i + 1];
  if (args[i] === "--once") once = true;
  else if (args[i] === "--repo" && value) repo = args[++i];
  else if (args[i] === "--state" && value) stateFile = args[++i];
  else if (args[i] === "--log" && value) logFile = args[++i];
  else if (args[i] === "--branch" && value) branch = args[++i];
  else if (args[i] === "--interval-s" && value) intervalS = Number(args[++i]);
  else if (args[i] === "--timeout-min" && value) timeoutMin = Number(args[++i]);
  else refuse(`unknown argument ${args[i]}`);
}
if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo) || repo.includes("..")) refuse("--repo must be owner/repo");
if (!stateFile) refuse("--state must name a file");
if (!/^[A-Za-z0-9._/-]+$/.test(branch)) refuse("--branch holds a character that a branch name can't use here");
if (!(timeoutMin >= 0) || !(intervalS >= 0)) refuse("--timeout-min and --interval-s must be 0 or more");

const GH = process.env.RAVINTIO_GH || "gh";
const MAX_FAILS = 10;
const PASS = new Set(["success", "neutral"]);
const api = (path) => JSON.parse(execFileSync(GH, ["api", path], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));

function sleep(seconds) {
  if (seconds > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, seconds * 1000);
}

function say(text) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  console.log(`${pad(now.getHours())}:${pad(now.getMinutes())} ${id}: ${text}`);
}

// Returns the phase headings of the build log, such as "P1 Plan". An archived log gives none.
function phases() {
  if (!existsSync(logFile)) return [];
  return [...readFileSync(logFile, "utf8").matchAll(/^### (P[0-4]): ([A-Za-z ]+?)[ \t\r]*$/gm)].map((m) => `${m[1]} ${m[2]}`);
}

function readState() {
  if (!existsSync(stateFile)) return null;
  try {
    const held = JSON.parse(readFileSync(stateFile, "utf8"));
    return held && typeof held.prs === "object" && held.prs !== null ? held : null;
  } catch {
    return null;
  }
}

function saveState(state) {
  try {
    writeFileSync(`${stateFile}.tmp`, JSON.stringify(state));
    renameSync(`${stateFile}.tmp`, stateFile);
  } catch {
    refuse(`can't write ${stateFile}`);
  }
}

// Reads the pull requests of the branch, oldest first, with the finished checks of each new or open one.
function readPulls(held) {
  const head = `${repo.split("/")[0]}:${encodeURIComponent(branch)}`;
  const pulls = api(`repos/${repo}/pulls?state=all&head=${head}`)
    .map((p) => ({ n: Number(p.number), state: p.merged_at ? "merged" : p.state, sha: String(p.head.sha) }))
    .sort((a, b) => a.n - b.n);
  for (const pull of pulls) {
    const known = held?.prs[pull.n];
    if (pull.state !== "open" && (!held || (known && known.state !== "open"))) continue;
    const runs = api(`repos/${repo}/commits/${pull.sha}/check-runs`).check_runs ?? [];
    pull.checks = runs.filter((r) => r.status === "completed" && r.conclusion !== "skipped");
  }
  return pulls;
}

const cleanName = (name) => String(name).replace(/[\x00-\x1f\x7f]+/g, " ").slice(0, 80);

// Prints the events since the held state and returns the new state.
function report(held, seenPhases, pulls) {
  const state = { phase: seenPhases.at(-1) ?? held?.phase ?? null, prs: {} };
  if (held) {
    const from = seenPhases.lastIndexOf(held.phase);
    for (const phase of from >= 0 ? seenPhases.slice(from + 1) : seenPhases.slice(-1)) say(`${phase} started`);
  }
  for (const pull of pulls) {
    const known = held?.prs[pull.n];
    const sameHead = known?.sha === pull.sha;
    const seen = new Set(sameHead ? known.seen : []);
    if (held && !known) say(`PR #${pull.n} opened`);
    if (known && !sameHead) say(`PR #${pull.n} has a new push, ${pull.sha.slice(0, 7)}. CI restarts`);
    for (const run of pull.checks ?? []) {
      if (seen.has(run.id)) continue;
      seen.add(run.id);
      if (!held) continue;
      const name = cleanName(run.name);
      if (PASS.has(run.conclusion)) say(`check ${name} passed on PR #${pull.n}`);
      else say(`check ${name} failed on PR #${pull.n} (${cleanName(run.conclusion)}). Log: gh run view --job ${Number(run.id)} --log-failed --repo ${repo}`);
    }
    if (held && pull.state !== (known?.state ?? "open")) {
      const text = { merged: "merged", closed: "closed without a merge", open: "opened again" }[pull.state];
      say(`PR #${pull.n} ${text}`);
    }
    state.prs[pull.n] = { state: pull.state, sha: pull.sha, seen: [...seen] };
  }
  if (!held) {
    const last = pulls.at(-1);
    say(`watching from ${state.phase ?? "no phase"}, ${last ? `PR #${last.n} ${last.state}` : "no PR"}`);
  }
  return state;
}

let held = readState();
let fails = 0;
const deadline = Date.now() + timeoutMin * 60_000;
for (;;) {
  let pulls = null;
  try {
    pulls = readPulls(held);
    fails = 0;
  } catch {
    fails += 1;
    if (fails >= MAX_FAILS) refuse(`${MAX_FAILS} API reads failed in a row. Start it again with the same command`);
  }
  if (pulls) {
    held = report(held, phases(), pulls);
    saveState(held);
    if (pulls.at(-1)?.state === "merged") process.exit(0);
  }
  if (once) process.exit(pulls ? 0 : 2);
  if (Date.now() >= deadline) {
    process.stderr.write(`progress-watch: no merge within ${timeoutMin} minutes. Start it again with the same command\n`);
    process.exit(3);
  }
  sleep(intervalS);
}
