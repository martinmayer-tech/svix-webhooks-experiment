// req-001-progress-watch: a script prints each progress event of a feature once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK, tempDir } from "./helpers.mjs";
import { fakeGh } from "./gh-fake.mjs";

const ID = "0000005-demo";
const REPO = "acme/widget";
const A = "a".repeat(40);
const B = "b".repeat(40);
const PULLS = `repos/${REPO}/pulls?state=all&head=acme:feat%2F${ID}`;
const CHECKS = (sha) => `repos/${REPO}/commits/${sha}/check-runs`;

const pr = (over = {}) => ({ number: 7, state: "open", merged_at: null, head: { sha: A }, title: "Ignore this title", ...over });
const run = (id, name, status, conclusion = null) => ({ id, name, status, conclusion });
const json = (value) => ({ json: value });
const checks = (...runs) => json({ check_runs: runs });
const log = (...phases) => phases.map((p) => `### ${p}\n\n| Field | Value |\n`).join("\n");

function watcher(t) {
  const dir = tempDir(t);
  const logFile = join(dir, "build-log.md");
  const state = join(dir, "state.json");
  return {
    state,
    log: (...phases) => writeFileSync(logFile, log(...phases)),
    watch(responses, extra = ["--once"]) {
      const { env } = fakeGh(responses);
      const r = spawnSync(process.execPath, [join(PACK, "scripts/progress-watch.mjs"), ID, "--repo", REPO, "--log", logFile, "--state", state, "--interval-s", "0", ...extra], { env, encoding: "utf8" });
      return { ...r, lines: r.stdout.trim().split("\n").filter(Boolean) };
    },
  };
}

test("req-001-progress-watch: the first start prints one line with the current state", (t) => {
  const w = watcher(t);
  w.log("P0: Discovery", "P1: Plan");
  const r = w.watch({ [PULLS]: [json([pr()])], [CHECKS(A)]: [checks(run(1, "tests", "completed", "success"))] });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.lines.length, 1);
  assert.match(r.lines[0], /^\d{2}:\d{2} 0000005-demo: watching from P1 Plan, PR #7 open$/);
});

test("req-001-progress-watch: each phase, pull request, push, and check change prints one line", (t) => {
  const w = watcher(t);
  w.log("P0: Discovery");
  assert.match(w.watch({ [PULLS]: [json([])] }).lines[0], /watching from P0 Discovery, no PR$/);
  w.log("P0: Discovery", "P1: Plan", "P2: Implement");
  let r = w.watch({ [PULLS]: [json([])] });
  assert.deepEqual(r.lines.map((l) => l.slice(6)), [`${ID}: P1 Plan started`, `${ID}: P2 Implement started`]);
  r = w.watch({ [PULLS]: [json([pr()])], [CHECKS(A)]: [checks(run(1, "tests", "in_progress"), run(2, "cleanup", "completed", "skipped"))] });
  assert.deepEqual(r.lines.map((l) => l.slice(6)), [`${ID}: PR #7 opened`]);
  r = w.watch({ [PULLS]: [json([pr()])], [CHECKS(A)]: [checks(run(1, "tests", "completed", "failure"))] });
  assert.equal(r.lines.length, 1);
  assert.match(r.lines[0], /check tests failed on PR #7 \(failure\)\. Log: gh run view --job 1 --log-failed --repo acme\/widget$/);
  r = w.watch({ [PULLS]: [json([pr({ head: { sha: B } })])], [CHECKS(B)]: [checks(run(3, "tests", "completed", "success"))] });
  assert.deepEqual(r.lines.map((l) => l.slice(6)), [`${ID}: PR #7 has a new push, bbbbbbb. CI restarts`, `${ID}: check tests passed on PR #7`]);
});

test("req-001-progress-watch: a restart with the same state file prints new events only", (t) => {
  const w = watcher(t);
  w.log("P0: Discovery");
  const same = { [PULLS]: [json([pr()])], [CHECKS(A)]: [checks(run(1, "tests", "completed", "success"))] };
  assert.equal(w.watch(same).lines.length, 1);
  assert.equal(w.watch(same).lines.length, 0);
  assert.ok(existsSync(w.state));
});

test("req-001-progress-watch: the watch ends when the pull request merges", (t) => {
  const w = watcher(t);
  w.log("P4: Ship");
  const merged = pr({ state: "closed", merged_at: "2026-12-28T00:00:00Z" });
  const r = w.watch({ [PULLS]: [json([pr()]), json([merged])], [CHECKS(A)]: [checks()] }, []);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.lines.at(-1), /PR #7 merged$/);
});

test("req-001-progress-watch: a PR closed without a merge prints one line and the watch goes on", (t) => {
  const w = watcher(t);
  w.log("P4: Ship");
  const r = w.watch({ [PULLS]: [json([pr()]), json([pr({ state: "closed" })])], [CHECKS(A)]: [checks()] }, ["--timeout-min", "0.02"]);
  assert.equal(r.status, 3);
  assert.equal(r.lines.filter((l) => /closed without a merge/.test(l)).length, 1);
  assert.match(r.stderr, /same command/);
});

test("req-001-progress-watch: 9 failed polls pass and the tenth ends the watch", (t) => {
  const w = watcher(t);
  w.log("P0: Discovery");
  const fail = { exit: 1 };
  const merged = json([pr({ state: "closed", merged_at: "2026-12-28T00:00:00Z" })]);
  assert.equal(w.watch({ [PULLS]: [...Array(9).fill(fail), merged], [CHECKS(A)]: [checks()] }, []).status, 0);
  assert.equal(watcher(t).watch({ [PULLS]: [fail] }, []).status, 2);
});

test("req-001-progress-watch: a title never reaches the output, and a check name loses control characters", (t) => {
  const w = watcher(t);
  w.log("P0: Discovery");
  w.watch({ [PULLS]: [json([])] });
  const r = w.watch({ [PULLS]: [json([pr()])], [CHECKS(A)]: [checks(run(1, "te\x1b[31m\nsts", "completed", "success"))] });
  assert.doesNotMatch(r.stdout, /Ignore this title|\x1b/);
  assert.equal(r.lines.length, 2);
});

test("req-001-progress-watch: a bad argument exits 2", () => {
  const call = (...args) => spawnSync(process.execPath, [join(PACK, "scripts/progress-watch.mjs"), ...args], { encoding: "utf8" });
  for (const args of [["demo", "--repo", REPO, "--state", "x"], [ID, "--repo", "acme", "--state", "x"], [ID, "--repo", REPO]]) {
    const r = call(...args);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /^progress-watch: /);
  }
});

test("req-001-progress-watch: the dispatch reference names the watch and the relay", () => {
  const text = readFileSync(join(PACK, "skills/ravintio-orchestrator/references/orchestrator-subagent-dispatch.md"), "utf8");
  assert.match(text, /progress-watch\.mjs \{feature-id\}/);
  assert.match(text, /Relay each line/);
});
