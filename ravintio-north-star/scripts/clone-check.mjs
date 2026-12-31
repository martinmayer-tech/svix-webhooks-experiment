#!/usr/bin/env node
/**
 * clone-check.mjs: warns about a stale clone at session start (ADR-0080, point 6).
 *
 * Usage: node clone-check.mjs [projectDir] [--session id]
 *
 * Fetches origin/main, then prints one line per finding. It prints nothing when
 * there is nothing to say, and always exits 0. The session hook puts the output
 * in the model's context. For that reason it holds only fixed text, numbers, and
 * ids that pass a strict pattern. It never prints a branch name or other repo text.
 *
 * The fetch updates the remote-tracking ref. The script changes no branch, index,
 * or work-tree file.
 *
 * --session runs the check once per session. The ids are held in the file
 * ravintio-clone-check in the git folder. The script writes the id before the
 * fetch, so a slow fetch never repeats on each prompt. An id that does not pass
 * the pattern leaves no record.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const TOTAL_MS = 5500;
const FETCH_MS = 4000;
const GIT_MS = 1500;
const KEPT_SESSIONS = 50;
const MAIN = "refs/remotes/origin/main";
const SESSION_OK = /^[A-Za-z0-9._-]{1,100}$/;
const ID_OK = /^\d{7}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_OK = /^\d{4}-\d{2}-\d{2}(?:-\d+)?$/;

const deadline = Date.now() + TOTAL_MS;
const out = [];
let root = process.cwd();

// The time one git run may take: its own limit, cut to what is left in total.
const limit = (ms) => Math.max(1, Math.min(ms, deadline - Date.now()));

// Runs git in the project folder. Returns trimmed stdout, or null on any failure.
function git(...args) {
  const run = spawnSync("git", args, {
    cwd: root, encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"],
    timeout: limit(GIT_MS), maxBuffer: 16 * 1024 * 1024,
  });
  return run.error || run.status !== 0 ? null : run.stdout.trim();
}

// No prompt may wait for a person. A configured ssh command stays in use.
function fetchEnv() {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_ASKPASS: "", GCM_INTERACTIVE: "never" };
  if (!env.GIT_SSH_COMMAND && !env.GIT_SSH) {
    env.GIT_SSH_COMMAND = `${git("config", "--get", "core.sshCommand") || "ssh"} -o BatchMode=yes`;
  }
  return env;
}

function fetchMain() {
  const env = fetchEnv();
  // No pipes, so an ssh process that outlives git cannot hold this run open.
  const run = spawnSync("git", ["fetch", "--quiet", "--no-tags", "origin", "main"], {
    cwd: root, env, stdio: "ignore", timeout: limit(FETCH_MS),
  });
  return !run.error && run.status === 0;
}

// True when this session already ran the check. Otherwise records the id.
function seenSession(id) {
  if (!SESSION_OK.test(id)) return false;
  const path = git("rev-parse", "--git-path", "ravintio-clone-check");
  if (path === null) return false;
  const file = resolve(root, path);
  let ids = [];
  try {
    ids = readFileSync(file, "utf-8").split("\n").filter(Boolean);
  } catch { /* no record yet */ }
  if (ids.includes(id)) return true;
  try {
    writeFileSync(file, [...ids, id].slice(-KEPT_SESSIONS).join("\n") + "\n");
  } catch { /* a failed record only means a later prompt checks again */ }
  return false;
}

// The id of a feat/ or hotfix/ branch whose archive is on origin/main, or null.
function shippedId(branch) {
  const id = /^(?:feat|hotfix)\/(.*)$/.exec(branch)?.[1];
  if (!id || !ID_OK.test(id)) return null;
  const folders = git("ls-tree", "-d", "--name-only", MAIN, "plan/_archive/");
  const shipped = (folders ?? "").split("\n")
    .map((path) => path.slice(path.lastIndexOf("/") + 1))
    .some((name) => name.startsWith(`${id}-`) && DATE_OK.test(name.slice(id.length + 1)));
  return shipped ? id : null;
}

function check(sessionId) {
  if (git("rev-parse", "--is-inside-work-tree") !== "true") return;
  if (git("remote", "get-url", "origin") === null) return;
  if (sessionId !== null && seenSession(sessionId)) return;

  const fetched = fetchMain();
  const known = git("rev-parse", "--verify", "--quiet", MAIN) !== null;
  if (!fetched) {
    out.push(known
      ? "clone check: the fetch failed or timed out. The check used the last known main."
      : "clone check: the fetch failed or timed out. This clone has no origin/main, so nothing else was checked.");
  }
  if (!known) return;

  const behind = Number(git("rev-list", "--count", `HEAD..${MAIN}`) ?? 0);
  if (behind > 0) out.push(`stale clone: ${behind} ${behind === 1 ? "commit" : "commits"} behind GitHub main`);
  const branch = (git("symbolic-ref", "--quiet", "HEAD") ?? "").replace(/^refs\/heads\//, "");
  const shipped = shippedId(branch);
  if (shipped) out.push(`stale branch: ${shipped} has shipped`);
  if (behind === 0 && !shipped) return;

  // --no-optional-locks stops git status from rewriting the index.
  const status = git("--no-optional-locks", "status", "--porcelain", "--untracked-files=normal");
  if (status === null) {
    out.push("uncommitted work: the check could not read the work tree. Check it before any update, and discard nothing.");
  } else if (status !== "") {
    out.push("uncommitted work: the clone holds uncommitted work. Nobody may discard it. " +
      "Commit it on a new branch before any update.");
  } else if (shipped) {
    out.push("next step: the tree is clean. Cut a new branch from origin/main.");
  } else if (branch === "main") {
    out.push("next step: the tree is clean. Run `git merge --ff-only origin/main`.");
  } else {
    out.push("next step: the tree is clean. Run `git merge origin/main` on this branch before new work.");
  }
}

try {
  const args = process.argv.slice(2);
  const at = args.indexOf("--session");
  const sessionId = at >= 0 ? args.splice(at, 2)[1] ?? "" : null;
  if (args[0]) root = args[0];
  check(sessionId);
} catch {
  // Report what was found so far.
}

if (out.length) process.stdout.write(out.join("\n") + "\n");
