#!/usr/bin/env node
// Measures the CI jobs of a repo and reads the nightly run (feature 0000105, ADR-0080).
//
// Usage: node ci-lanes.mjs measure --repo <owner/repo> [--runs N]
//        node ci-lanes.mjs nightly --repo <owner/repo> [--workflow nightly.yml]
//
//   measure  Reads the latest successful pull_request workflow runs (default 20, limit
//            100) and their jobs. Prints the median minutes per job, a lane per job, and
//            whether a move to nightly saves 3 minutes or more. Exit 0 when printed,
//            1 when no completed pull request run has a job to measure.
//   nightly  Reads the newest completed schedule or workflow_dispatch run of the nightly
//            workflow on the default branch. Exit 0 when it passed, or when there is no
//            workflow or no run yet. Exit 1 when it did not pass.
//
// The saving comes from job start and end times only. A kept job never moves earlier in
// the estimate, so the script understates the saving when a kept job waits for a moved
// one. When a workflow has several runs on one head commit, the newest of the runs with
// the most jobs counts. A close run that only deletes the branch then drops out.
//
// A bad argument or a failed read exits 2 with one stderr line. The script calls gh with
// an argument array and never a shell. RAVINTIO_GH names another gh program, for tests.
// The script writes no file.

import { execFileSync } from "node:child_process";

function refuse(message) {
  process.stderr.write(`ci-lanes: ${message}\n`);
  process.exit(2);
}

const USAGE = "usage: ci-lanes.mjs measure --repo <owner/repo> [--runs N] | nightly --repo <owner/repo> [--workflow nightly.yml]";
const args = process.argv.slice(2);
const [mode] = args;
if (mode !== "measure" && mode !== "nightly") refuse(USAGE);
let repo = "";
let limit = 20;
let workflow = "nightly.yml";
for (let i = 1; i < args.length; i++) {
  const value = args[i + 1];
  if (args[i] === "--repo" && value) repo = args[++i];
  else if (args[i] === "--runs" && value && mode === "measure") limit = Number(args[++i]);
  else if (args[i] === "--workflow" && value && mode === "nightly") workflow = args[++i];
  else refuse(`unknown argument ${args[i]}`);
}
if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo) || repo.includes("..")) refuse("--repo must be owner/repo");
if (!Number.isInteger(limit) || limit < 1 || limit > 100) refuse("--runs must be a whole number from 1 to 100");
if (!/^[A-Za-z0-9._-]+\.ya?ml$/.test(workflow) || workflow.includes("..")) refuse("--workflow must be a workflow file name");

const GH = process.env.RAVINTIO_GH || "gh";

// With missingOk, a 404 returns null. Every other failure ends the script.
function api(path, { missingOk = false } = {}) {
  try {
    const out = execFileSync(GH, ["api", path], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    return JSON.parse(out);
  } catch (error) {
    if (missingOk && String(error.stderr ?? "").includes("(HTTP 404)")) return null;
    refuse(`the read of ${path} failed`);
  }
}

function list(body, key, path) {
  if (!Array.isArray(body?.[key])) refuse(`the read of ${path} returned no ${key} list`);
  return body[key].filter((item) => item && typeof item === "object");
}

function jobsOf(runId) {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const path = `repos/${repo}/actions/runs/${runId}/jobs?per_page=100&page=${page}`;
    const jobs = list(api(path), "jobs", path);
    all.push(...jobs);
    if (jobs.length < 100) break;
  }
  return all;
}

// Job names and conclusions come from the repo, so they are untrusted text.
function clean(text) {
  const flat = String(text ?? "").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ").trim();
  const chars = [...flat];
  const cut = chars.length > 80 ? `${chars.slice(0, 77).join("")}...` : flat;
  return cut.replace(/[\\|]/g, "\\$&");
}

const SLOW = new Set(["mutation", "mutations", "stryker", "soak", "endurance", "stress"]);
const LOAD_TOOLS = new Set(["k6", "artillery", "gatling", "locust"]);
const TEST_WORDS = new Set(["test", "tests", "testing"]);
const TEST_DATA = new Set(["data", "fixture", "fixtures"]);
const EDGE_NEIGHBOURS = new Set(["e2e", "browser", "browsers", "playwright", "cypress"]);
const EDGE_OTHER = new Set(["case", "cases", "function", "functions", "runtime", "worker", "workers", "config"]);

// "load" alone is too common, so it needs a test word or a load tool beside it.
function isLoadTest(words) {
  return words.some((word, i) => {
    if (word !== "load") return false;
    const before = words[i - 1];
    const after = words[i + 1];
    if (words.every((w) => w === "load" || /^\d+$/.test(w))) return true;
    if (LOAD_TOOLS.has(before) || LOAD_TOOLS.has(after)) return true;
    if (TEST_WORDS.has(after)) return !TEST_DATA.has(words[i + 2]);
    return TEST_WORDS.has(before) && (after === undefined || /^\d+$/.test(after));
  });
}

// A job that also runs Chromium or Chrome stays on the PR. "edge" alone has other
// meanings, so it needs a browser word beside it or its own matrix value.
function isExtraBrowser(name, words) {
  if (words.includes("chrome") || words.includes("chromium")) return false;
  if (words.some((w) => w === "firefox" || w === "webkit" || w === "safari" || w === "msedge")) return true;
  if (/\b(microsoft|ms)[ _-]edge\b/i.test(name)) return true;
  const matrix = [...name.matchAll(/[([]([^)\]]*)[)\]]/g)].flatMap((m) => m[1].split(","));
  if (matrix.some((v) => v.trim().toLowerCase() === "edge")) return true;
  return words.some((word, i) => word === "edge" && !EDGE_OTHER.has(words[i + 1])
    && (EDGE_NEIGHBOURS.has(words[i - 1]) || EDGE_NEIGHBOURS.has(words[i + 1])));
}

function isNightlyCandidate(name) {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return words.some((w) => SLOW.has(w)) || isLoadTest(words) || isExtraBrowser(name, words);
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Rounds down, so a saving under the threshold never prints as the threshold.
const minutes = (ms) => (Math.floor(ms / 6000) / 10).toFixed(1);
const THRESHOLD_MS = 3 * 60_000;

function timedJobs(runId) {
  return jobsOf(runId)
    .filter((job) => job.conclusion !== "skipped")
    .map((job) => ({ name: String(job.name ?? ""), start: Date.parse(job.started_at), end: Date.parse(job.completed_at) }))
    .filter((job) => job.end >= job.start);
}

function measure() {
  const path = `repos/${repo}/actions/runs?event=pull_request&status=success&per_page=${limit}`;
  const runs = list(api(path), "workflow_runs", path).filter((run) => Number.isSafeInteger(run.id)
    && run.event === "pull_request" && run.status === "completed" && run.conclusion === "success");

  const commits = new Map();
  for (const run of runs) {
    const jobs = timedJobs(run.id);
    if (jobs.length === 0) continue;
    const workflows = commits.get(run.head_sha) ?? new Map();
    commits.set(run.head_sha, workflows);
    const found = { jobs, created: Date.parse(run.created_at) || 0, id: run.id };
    const best = workflows.get(run.workflow_id);
    if (!best || (jobs.length - best.jobs.length || found.created - best.created || found.id - best.id) > 0) {
      workflows.set(run.workflow_id, found);
    }
  }
  if (commits.size === 0) {
    process.stderr.write("ci-lanes: no completed pull request run to measure\n");
    process.exitCode = 1;
    return;
  }

  const durations = new Map();
  const flagged = new Set();
  const wallNow = [];
  const wallAfter = [];
  let emptyPr = false;
  for (const workflows of commits.values()) {
    const jobs = [...workflows.values()].flatMap((run) => run.jobs);
    const start = Math.min(...jobs.map((job) => job.start));
    const now = Math.max(...jobs.map((job) => job.end)) - start;
    const kept = [];
    for (const job of jobs) {
      if (!durations.has(job.name)) durations.set(job.name, []);
      durations.get(job.name).push(job.end - job.start);
      if (isNightlyCandidate(job.name)) flagged.add(job.name);
      else kept.push(job);
    }
    if (kept.length === 0) emptyPr = true;
    wallNow.push(now);
    wallAfter.push(kept.length ? Math.max(...kept.map((job) => job.end)) - start : now);
  }

  const now = median(wallNow);
  const after = median(wallAfter);
  const saving = now - after;
  console.log(`# CI lanes: ${repo}\n`);
  console.log(`Runs read: ${runs.length}. Head commits: ${commits.size}.\n`);
  console.log("| Job | Median minutes | Samples | Lane |");
  console.log("|-----|---------------:|--------:|------|");
  const rows = [...durations].map(([name, times]) => ({ name, time: median(times), samples: times.length }));
  for (const row of rows.sort((a, b) => b.time - a.time)) {
    console.log(`| ${clean(row.name)} | ${minutes(row.time)} | ${row.samples} | ${flagged.has(row.name) ? "nightly candidate" : "PR"} |`);
  }
  console.log(`\n- Wall time now, median per commit: ${minutes(now)} min`);
  console.log(`- Wall time after a move, median per commit: ${minutes(after)} min`);
  console.log(`- Saving: ${minutes(saving)} min\n`);
  console.log("The estimate uses job times only. If a kept job waits for a moved one, the real saving can be higher.\n");

  let reason = "";
  if (emptyPr) reason = "every job of at least one commit is flagged, so the PR would run nothing";
  else if (flagged.size === 0) reason = "no job name is flagged";
  else if (saving < THRESHOLD_MS) reason = "the saving is under 3 minutes";
  if (reason) {
    console.log(`**Verdict:** Move nothing. The saving is ${minutes(saving)} min, and ${reason}.`);
    return;
  }
  console.log(`**Verdict:** Move these jobs to nightly: ${[...flagged].map(clean).join(", ")}.\n`);
  console.log("Before the move:");
  console.log("- Read `## Quality bar` in plan/north-star.md first. If it requires the tests on every PR, move nothing and record the exception in an ADR.");
  console.log("- Keep the score floors, client counts, and durations.");
}

const PASS = new Set(["success", "skipped", "neutral"]);

function nightly() {
  const branch = api(`repos/${repo}`)?.default_branch;
  if (typeof branch !== "string" || !branch) refuse(`the read of repos/${repo} returned no default branch`);
  const path = `repos/${repo}/actions/workflows/${workflow}/runs?branch=${encodeURIComponent(branch)}&status=completed&per_page=100`;
  const body = api(path, { missingOk: true });
  if (body === null) {
    console.log(`ci-lanes: no nightly workflow (${workflow})`);
    return;
  }
  const [latest] = list(body, "workflow_runs", path)
    .filter((run) => run.status === "completed" && (run.event === "schedule" || run.event === "workflow_dispatch"))
    .sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || b.id - a.id);
  if (!latest) {
    console.log("ci-lanes: no completed nightly run yet");
    return;
  }
  if (!Number.isSafeInteger(latest.id)) refuse(`the read of ${path} returned a run with no id`);
  const day = /^\d{4}-\d{2}-\d{2}/.exec(String(latest.created_at))?.[0] ?? "unknown date";
  if (PASS.has(latest.conclusion)) {
    console.log(`ci-lanes: the latest nightly run passed (run ${latest.id}, ${day})`);
    return;
  }
  const failed = jobsOf(latest.id).filter((job) => job.conclusion && !PASS.has(job.conclusion)).map((job) => clean(job.name));
  console.log(`ci-lanes: the latest nightly run did not pass: run ${latest.id}, ${day}, ${clean(latest.conclusion)}.`);
  console.log(`Failed jobs: ${failed.join(", ") || "none listed"}.`);
  console.log("This failure becomes the first row of the next bundle.");
  process.exitCode = 1;
}

if (mode === "measure") measure();
else nightly();
