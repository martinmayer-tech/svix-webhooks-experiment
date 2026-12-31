// req-002-ci-lanes: a script measures the CI jobs, and a nightly template ships
// (feature 0000105, ADR-0080).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK, tempDir } from "./helpers.mjs";
import { fakeGh } from "./gh-fake.mjs";

const REPO = "acme/widget";
const listPath = (n = 20) => `repos/${REPO}/actions/runs?event=pull_request&status=success&per_page=${n}`;
const jobsPath = (id) => `repos/${REPO}/actions/runs/${id}/jobs?per_page=100&page=1`;
const NIGHTLY = `repos/${REPO}/actions/workflows/nightly.yml/runs?branch=main&status=completed&per_page=100`;

const lanes = (args, env) =>
  spawnSync(process.execPath, [join(PACK, "scripts/ci-lanes.mjs"), ...args], { env, encoding: "utf8" });

const at = (minute) => new Date(Date.UTC(2026, 0, 1, 0, 0) + minute * 60_000).toISOString();
const job = (name, start, end, conclusion = "success") => ({
  name, status: "completed", conclusion,
  started_at: start === null ? null : at(start), completed_at: end === null ? null : at(end),
});
const run = (id, sha, extra = {}) => ({
  id, head_sha: sha, workflow_id: 1, status: "completed", conclusion: "success",
  event: "pull_request", created_at: at(id), ...extra,
});

// Fake responses for a list of runs, each with its jobs.
function prRuns(entries, per = 20) {
  const responses = { [listPath(per)]: [{ json: { workflow_runs: entries.map((e) => e.run) } }] };
  for (const e of entries) responses[jobsPath(e.run.id)] = [{ json: { jobs: e.jobs } }];
  return responses;
}

function measure(entries, extra = [], per = 20) {
  const { env } = fakeGh(prRuns(entries, per));
  return lanes(["measure", "--repo", REPO, ...extra], env);
}

const PROXIMITY = [job("mutation", 0, 18), job("long soak", 0, 10), job("end-to-end", 0, 9)];
const EVENT_STORMING = [job("mutation", 0, 7), job("unit", 0, 5), job("end-to-end", 0, 6)];

test("req-002-ci-lanes: proximity chat moves mutation and soak and saves 9 minutes", () => {
  const r = measure([{ run: run(1, "a"), jobs: PROXIMITY }]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\| mutation \| 18\.0 \| 1 \| nightly candidate \|/);
  assert.match(r.stdout, /\| long soak \| 10\.0 \| 1 \| nightly candidate \|/);
  assert.match(r.stdout, /\| end-to-end \| 9\.0 \| 1 \| PR \|/);
  assert.match(r.stdout, /Wall time now[^\n]*18\.0 min/);
  assert.match(r.stdout, /Wall time after[^\n]*9\.0 min/);
  assert.match(r.stdout, /Saving: 9\.0 min/);
  assert.match(r.stdout, /Move these jobs to nightly: mutation, long soak\./);
  assert.match(r.stdout, /## Quality bar/);
  assert.match(r.stdout, /score floors, client counts, and durations/);
  assert.match(r.stdout, /real saving can be higher/);
  assert.doesNotMatch(r.stdout, /Move nothing/);
});

test("req-002-ci-lanes: event-storming moves nothing for jobs of 5 to 7 minutes", () => {
  const r = measure([{ run: run(1, "a"), jobs: EVENT_STORMING }]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Move nothing/);
  assert.match(r.stdout, /saving is 1\.0 min/);
  assert.match(r.stdout, /under 3 minutes/);
  assert.doesNotMatch(r.stdout, /Move these jobs/);
});

test("req-002-ci-lanes: a saving of exactly 3 minutes moves the job", () => {
  const r = measure([{ run: run(1, "a"), jobs: [job("mutation", 0, 9), job("unit", 0, 6)] }]);
  assert.match(r.stdout, /Move these jobs to nightly: mutation\./);
});

test("req-002-ci-lanes: the medians cover every commit", () => {
  const r = measure([1, 2, 3].map((n) => ({
    run: run(n, `sha${n}`), jobs: [job("mutation", 0, 10 * n), job("unit", 1, 5)],
  })));
  assert.match(r.stdout, /\| mutation \| 20\.0 \| 3 \|/);
  assert.match(r.stdout, /Saving: 15\.0 min/);
});

test("req-002-ci-lanes: a job is flagged by whole words only", () => {
  const flagged = [
    "mutation tests", "Stryker", "Long-Soak", "endurance (2)", "load test", "load-tests", "k6 load", "load",
    "stress", "Stress_Test", "e2e (firefox)", "WebKit", "browser tests (ubuntu-latest, safari)", "e2e (edge)",
    "msedge", "Microsoft Edge", "edge browser",
  ];
  const kept = [
    "load fixtures", "load test data", "upload", "download artifacts", "edge function tests", "edge",
    "e2e edge cases", "deploy to edge", "e2e (chromium)", "Chrome", "end-to-end", "browser tests",
    "e2e (chromium, firefox)", "soaking", "distress signals", "lint",
  ];
  const jobs = [...flagged, ...kept].map((name) => job(name, 0, 5));
  const r = measure([{ run: run(1, "a"), jobs }]);
  assert.equal(r.status, 0, r.stderr);
  const lane = new Map([...r.stdout.matchAll(/^\| (.+?) \| [\d.]+ \| \d+ \| (PR|nightly candidate) \|$/gm)].map((m) => [m[1], m[2]]));
  for (const name of flagged) assert.equal(lane.get(name), "nightly candidate", name);
  for (const name of kept) assert.equal(lane.get(name), "PR", name);
});

test("req-002-ci-lanes: when every job of a commit is flagged, nothing moves", () => {
  const r = measure([{ run: run(1, "a"), jobs: [job("mutation", 0, 18), job("soak", 0, 10)] }]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Move nothing/);
  assert.match(r.stdout, /the PR would run nothing/);
});

test("req-002-ci-lanes: several workflows on one commit form one wall time", () => {
  const r = measure([
    { run: run(1, "a"), jobs: [job("unit", 0, 4)] },
    { run: run(2, "a", { workflow_id: 2 }), jobs: [job("mutation", 1, 20)] },
  ]);
  assert.match(r.stdout, /Head commits: 1\./);
  assert.match(r.stdout, /Wall time now[^\n]*20\.0 min/);
  assert.match(r.stdout, /Saving: 16\.0 min/);
});

test("req-002-ci-lanes: the newest run of a workflow on a commit counts", () => {
  const r = measure([
    { run: run(2, "a"), jobs: [job("unit", 100, 105)] },
    { run: run(1, "a"), jobs: [job("unit", 0, 30)] },
  ]);
  assert.match(r.stdout, /\| unit \| 5\.0 \| 1 \|/);
});

test("req-002-ci-lanes: a later close run does not replace the test run", () => {
  const r = measure([
    { run: run(2, "a"), jobs: [job("unit", null, null, "skipped"), job("cleanup-branch", 500, 501)] },
    { run: run(1, "a"), jobs: [job("unit", 0, 6), job("lint", 0, 2), job("cleanup-branch", null, null, "skipped")] },
  ]);
  assert.match(r.stdout, /\| unit \| 6\.0 \| 1 \|/);
  assert.match(r.stdout, /Wall time now[^\n]*6\.0 min/);
  assert.doesNotMatch(r.stdout, /cleanup-branch/);
});

test("req-002-ci-lanes: skipped jobs and jobs without times are left out", () => {
  const r = measure([{ run: run(1, "a"), jobs: [
    job("unit", 0, 5), job("mutation", 0, 30, "skipped"), job("soak", 0, null), job("stress", null, 9),
  ] }]);
  assert.match(r.stdout, /Wall time now[^\n]*5\.0 min/);
  assert.doesNotMatch(r.stdout, /mutation|soak|stress/);
});

test("req-002-ci-lanes: --runs sets the page size, and only successful PR runs count", () => {
  const r = measure([
    { run: run(1, "a"), jobs: [job("unit", 0, 5)] },
    { run: run(2, "b", { conclusion: "failure" }), jobs: [job("broken", 0, 50)] },
    { run: run(3, "c", { event: "push" }), jobs: [job("pushed", 0, 50)] },
  ], ["--runs", "100"], 100);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Runs read: 1\./);
  assert.doesNotMatch(r.stdout, /broken|pushed/);
});

test("req-002-ci-lanes: no completed PR run exits 1", () => {
  const r = measure([]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no completed pull request run/);
});

test("req-002-ci-lanes: a failed or malformed read exits 2", () => {
  const failed = fakeGh({ [listPath()]: [{ exit: 1 }] });
  assert.equal(lanes(["measure", "--repo", REPO], failed.env).status, 2);
  const odd = fakeGh({ [listPath()]: [{ json: { message: "nope" } }] });
  assert.equal(lanes(["measure", "--repo", REPO], odd.env).status, 2);
  const jobs = fakeGh({ ...prRuns([{ run: run(1, "a"), jobs: [] }]), [jobsPath(1)]: [{ exit: 1 }] });
  assert.equal(lanes(["measure", "--repo", REPO], jobs.env).status, 2);
});

test("req-002-ci-lanes: a bad argument exits 2 before any read", () => {
  const { env, dir } = fakeGh({});
  for (const args of [
    [], ["later", "--repo", REPO], ["measure"], ["measure", "--repo", "a/../b"],
    ["measure", "--repo", REPO, "--runs", "101"], ["measure", "--repo", REPO, "--runs", "0"],
    ["measure", "--repo", REPO, "--workflow", "x.yml"], ["nightly", "--repo", REPO, "--workflow", "../x.yml"],
    ["nightly", "--repo", REPO, "--runs", "5"],
  ]) {
    assert.equal(lanes(args, env).status, 2, args.join(" "));
  }
  assert.equal(readFileSync(join(dir, "calls.log"), "utf8"), "");
});

test("req-002-ci-lanes: a hostile job name cannot break the table", () => {
  const hostile = "a | b\n| x |\x1b[31m\u{202e} \\| end";
  const r = measure([{ run: run(1, "a"), jobs: [job(hostile, 0, 5), job("n".repeat(500), 0, 4)] }]);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /[\x1b\u{202e}]/u);
  const rows = r.stdout.split("\n").filter((line) => line.startsWith("|"));
  assert.equal(rows.length, 4);
  for (const row of rows) assert.equal(row.replace(/\\./g, "").split("|").length, 6, row);
  assert.ok(rows.every((row) => row.length < 160));
});

const WORKFLOW_RUN = (id, conclusion, event = "schedule") => ({
  id, conclusion, event, status: "completed", created_at: at(id), head_branch: "main",
});

function nightly(responses) {
  const { env } = fakeGh({ [`repos/${REPO}`]: [{ json: { default_branch: "main" } }], ...responses });
  return lanes(["nightly", "--repo", REPO], env);
}
const runs = (...list) => ({ [NIGHTLY]: [{ json: { workflow_runs: list } }] });

test("req-002-ci-lanes: a passed nightly run exits 0", () => {
  const r = nightly(runs(WORKFLOW_RUN(3, "failure", "push"), WORKFLOW_RUN(2, "success"), WORKFLOW_RUN(1, "failure")));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /passed/);
});

test("req-002-ci-lanes: a failed nightly run names the failed jobs and exits 1", () => {
  const r = nightly({
    ...runs(WORKFLOW_RUN(1, "success"), WORKFLOW_RUN(7, "failure", "workflow_dispatch")),
    [jobsPath(7)]: [{ json: { jobs: [job("mutation", 0, 5, "failure"), job("soak", 0, 9, "timed_out"), job("lint", 0, 1)] } }],
  });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /run 7/);
  assert.match(r.stdout, /2026-01-01/);
  assert.match(r.stdout, /Failed jobs: mutation, soak\./);
  assert.match(r.stdout, /first row of the next bundle/);
});

test("req-002-ci-lanes: a cancelled nightly run is not a pass", () => {
  const r = nightly({ ...runs(WORKFLOW_RUN(4, "cancelled")), [jobsPath(4)]: [{ json: { jobs: [] } }] });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /cancelled/);
});

test("req-002-ci-lanes: a workflow with no run yet exits 0", () => {
  const r = nightly(runs());
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /no completed nightly run yet/);
});

// The shared fake cannot print a status line, so this gh fails as the real one does.
test("req-002-ci-lanes: a missing workflow file is no nightly workflow", (t) => {
  const dir = tempDir(t);
  const program = join(dir, "gh");
  writeFileSync(program, `#!/usr/bin/env node
if (process.argv.at(-1) === "repos/acme/widget") process.stdout.write('{"default_branch":"main"}');
else { process.stderr.write("gh: Not Found (HTTP " + process.env.FAKE_STATUS + ")\\n"); process.exit(1); }
`);
  chmodSync(program, 0o755);
  const env = (status) => ({ ...process.env, RAVINTIO_GH: program, FAKE_STATUS: status });
  const missing = lanes(["nightly", "--repo", REPO], env("404"));
  assert.equal(missing.status, 0, missing.stderr);
  assert.match(missing.stdout, /no nightly workflow/);
  assert.equal(lanes(["nightly", "--repo", REPO], env("500")).status, 2);
});

test("req-002-ci-lanes: a failed read in nightly mode exits 2, never a pass", () => {
  assert.equal(nightly({ [NIGHTLY]: [{ exit: 1 }] }).status, 2);
  assert.equal(nightly({ [NIGHTLY]: [{ json: {} }] }).status, 2);
  assert.equal(nightly({ [`repos/${REPO}`]: [{ exit: 1 }] }).status, 2);
  assert.equal(nightly({ ...runs(WORKFLOW_RUN(7, "failure")), [jobsPath(7)]: [{ exit: 1 }] }).status, 2);
});

const template = () => readFileSync(join(PACK, "templates/nightly-workflow.template.yml"), "utf8");

test("req-002-ci-lanes: the nightly template has no push or pull request trigger", () => {
  const block = template().split(/^on:\n/m)[1].split(/^(?=\S)/m)[0];
  const triggers = [...block.matchAll(/^  ([a-z_]+):/gm)].map((m) => m[1]);
  assert.deepEqual(triggers, ["schedule", "workflow_dispatch"]);
  assert.doesNotMatch(template(), /^\s*(push|pull_request|pull_request_target):/m);
});

test("req-002-ci-lanes: the nightly template is bounded and read only", () => {
  const text = template();
  assert.match(text, /^permissions:\n  contents: read$/m);
  assert.match(text, /^concurrency:\n  group:/m);
  const jobs = text.split(/^jobs:\n/m)[1].split(/^  (?=[a-z-]+:$)/m).filter((part) => /^[a-z-]+:\n/.test(part));
  assert.deepEqual(jobs.map((part) => part.split(":")[0]), ["mutation", "soak"]);
  for (const part of jobs) assert.match(part, /timeout-minutes: \d+/);
  const pin = readFileSync(join(PACK, "hooks/ravintio.yml"), "utf8").match(/actions\/checkout@[0-9a-f]{40}/)[0];
  assert.equal(text.split(pin).length - 1, 2);
  assert.equal(text.split("persist-credentials: false").length - 1, 2);
  assert.doesNotMatch(text.match(/cron: "([^"]+)"/)[1], /^0 /);
  assert.match(text, /\{\{mutation-command\}\}/);
  assert.match(text, /\{\{soak-command\}\}/);
});
