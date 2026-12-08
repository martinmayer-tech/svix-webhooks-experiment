// req-001-phase-blocks and req-002-rules: one pack script writes the build-log header,
// phase blocks, log lines, and the Summary, and the rules name it (feature 0000035).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PACK, runScript, tempDir } from "./helpers.mjs";

const SCRIPT = "scripts/build-log-phase.mjs";

function phase(log, args, clock) {
  return runScript(SCRIPT, [...args, "--log", log], { env: { RAVINTIO_MARK_CLOCK: clock } });
}

const NAMES = ["Discovery", "Plan", "Implement", "Validate and Accept", "Ship"];

test("req-001-phase-blocks: init, open, line, and close write the header and an exact block", (t) => {
  const log = join(tempDir(t), "build-log.md");
  let r = phase(log, ["init", "0000999-demo", "--speed", "fast"], "2026-12-06T05:00:00Z");
  assert.equal(r.status, 0, r.stderr);
  let text = readFileSync(log, "utf8");
  assert.match(text, /^# Build Log - 0000999-demo$/m);
  assert.match(text, /\| Feature ID \| `0000999-demo` \|/);
  assert.match(text, /\| Pipeline start \| `2026-12-06T05:00:00Z` \|/);
  assert.match(text, /\| Run speed \| `fast` \|/);
  assert.match(text, /^## Phase Log$/m);

  r = phase(log, ["open", "0", "--skills", "ravintio-orchestrator"], "2026-12-06T05:00:05Z");
  assert.equal(r.status, 0, r.stderr);
  r = phase(log, ["line", "Track: light."], "2026-12-06T05:00:30Z");
  assert.equal(r.status, 0, r.stderr);
  r = phase(log, ["close", "0", "--agents", "2"], "2026-12-06T05:02:10Z");
  assert.equal(r.status, 0, r.stderr);
  text = readFileSync(log, "utf8");
  const block = text.slice(text.indexOf("### P0: Discovery"));
  assert.match(block, /\| Start \| `2026-12-06T05:00:05Z` \|/);
  assert.match(block, /\| End \| `2026-12-06T05:02:10Z` \|/);
  assert.match(block, /\| Wall clock \| `2` \|/);
  assert.match(block, /\| Wall clock \(s\) \| `125` \|/);
  assert.match(block, /\| Skills loaded \| ravintio-orchestrator \|/);
  assert.match(block, /\| Agents spawned \| `2` \|/);
  assert.match(block, /- Track: light\. \(2026-12-06T05:00:30Z\)\n- Complete: P0 \(2026-12-06T05:02:10Z\)/);
});

test("req-001-phase-blocks: the block rows match the template rows", (t) => {
  const tpl = readFileSync(join(PACK, "templates/build-log.template.md"), "utf8");
  const p0 = tpl.slice(tpl.indexOf("### P0: Discovery"), tpl.indexOf("\n---\n", tpl.indexOf("### P0: Discovery")));
  const want = [...p0.matchAll(/^\| ([^|]+?) \|/gm)].map((m) => m[1]).filter((f) => f !== "Field" && !/^-+$/.test(f));
  const log = join(tempDir(t), "build-log.md");
  phase(log, ["init", "0000999-demo"], "2026-12-06T05:00:00Z");
  phase(log, ["open", "0", "--skills", "x"], "2026-12-06T05:00:01Z");
  const text = readFileSync(log, "utf8");
  const got = [...text.slice(text.indexOf("### P0:")).matchAll(/^\| ([^|]+?) \|/gm)].map((m) => m[1]).filter((f) => f !== "Field" && !/^-+$/.test(f));
  assert.deepEqual(got, want);
});

test("req-001-phase-blocks: summary closes P4 and a full script-written log passes the check", (t) => {
  const log = join(tempDir(t), "build-log.md");
  phase(log, ["init", "0000999-demo"], "2026-12-06T05:00:00Z");
  for (let n = 0; n < 5; n++) {
    const r = phase(log, ["open", String(n), "--skills", "s", ...(n === 2 ? ["--tier", "cheaper"] : [])], `2026-12-06T05:0${n}:00Z`);
    assert.equal(r.status, 0, r.stderr);
    if (n < 4) {
      const c = phase(log, ["close", String(n), ...(n === 2 ? ["--agents", "3", "--batches", "1"] : [])], `2026-12-06T05:0${n}:40Z`);
      assert.equal(c.status, 0, c.stderr);
    }
  }
  const r = phase(log, ["summary", "--self-corrections", "1"], "2026-12-06T05:05:30Z");
  assert.equal(r.status, 0, r.stderr);
  const text = readFileSync(log, "utf8");
  const p4 = text.slice(text.indexOf("### P4: Ship"), text.indexOf("## Summary"));
  assert.match(p4, /\| End \| `2026-12-06T05:05:30Z` \|/);
  assert.match(p4, /\| Wall clock \(s\) \| `90` \|/);
  assert.match(p4, /- Complete: P4 \(2026-12-06T05:05:30Z\)/);
  assert.match(text, /\| Total phases completed \| `5` \|/);
  assert.match(text, /\| Total wall clock \| `5` \|/);
  assert.match(text, /\| Total wall clock \(s\) \| `330` \|/);
  assert.match(text, /\| Total agents spawned \| `3` \|/);
  assert.match(text, /\| Phases using parallelism \| `1` \|/);
  assert.match(text, /\| Primary tier agent calls \| `0` \|/);
  assert.match(text, /\| Cheaper tier agent calls \| `3` \|/);
  assert.match(text, /\| Self-corrections \| `1` \|/);
  assert.match(text, /\| Phases skipped \| `none` \|/);
  for (const name of NAMES) assert.match(text, new RegExp(`### P\\d: ${name}`));
  const check = runScript("scripts/build-log-check.mjs", [log]);
  assert.equal(check.status, 0, check.stdout + check.stderr);
});

test("req-001-phase-blocks: each refusal exits 2 and leaves the log as it was", (t) => {
  const dir = tempDir(t);
  const log = join(dir, "build-log.md");
  assert.equal(phase(log, ["open", "0", "--skills", "x"], "2026-12-06T05:00:00Z").status, 2, "no log");
  assert.equal(existsSync(log), false);
  phase(log, ["init", "0000999-demo"], "2026-12-06T05:00:00Z");
  phase(log, ["open", "0", "--skills", "x"], "2026-12-06T05:00:01Z");
  const before = readFileSync(log, "utf8");
  const cases = [
    [["init", "0000999-demo"], "an existing log"],
    [["open", "1", "--skills", "x"], "another open block"],
    [["open", "5", "--skills", "x"], "a phase outside 0 to 4"],
    [["close", "1"], "a missing block"],
    [["line", "two\nlines"], "a line break"],
    [["summary", "--self-corrections", "0"], "P4 not open"],
    [["close", "0", "--agents", "x"], "a count that is not a whole number"],
    [["open", "0"], "a missing --skills"],
    [["dance"], "an unknown command"],
  ];
  for (const [args, why] of cases) {
    const r = phase(log, args, "2026-12-06T05:00:09Z");
    assert.equal(r.status, 2, `${why}: ${r.stderr}`);
    assert.match(r.stderr, /^build-log-phase: /, why);
    assert.equal(readFileSync(log, "utf8"), before, why);
  }
  assert.equal(phase(log, ["line", "x"], "05:00").status, 2, "a malformed test clock");
  phase(log, ["close", "0"], "2026-12-06T05:00:20Z");
  const closed = readFileSync(log, "utf8");
  assert.equal(phase(log, ["close", "0"], "2026-12-06T05:00:30Z").status, 2, "a closed block");
  assert.equal(phase(log, ["open", "0", "--skills", "x"], "2026-12-06T05:00:30Z").status, 2, "a second block for P0");
  assert.equal(readFileSync(log, "utf8"), closed);
});

function rule(file, id) {
  const t = readFileSync(join(PACK, file), "utf8");
  const start = t.indexOf(`<!-- rule: ${id} -->`);
  assert.ok(start >= 0, `${file} has rule ${id}`);
  const end = t.indexOf("\n", start);
  return t.slice(start, end < 0 ? undefined : end);
}

test("req-002-rules: the P0 start, phase, and ship rules name the script commands", () => {
  const ref = "skills/ravintio-orchestrator/references/";
  const p0 = rule(`${ref}orchestrator-p0-start-actions.md`, "p0-start-build-log");
  assert.match(p0, /build-log-phase\.mjs init/);
  assert.match(p0, /open 0/);
  assert.match(rule(`${ref}orchestrator-phase-invocation.md`, "phase-build-log-first"), /build-log-phase\.mjs open/);
  assert.match(rule(`${ref}orchestrator-phase-invocation.md`, "phase-close-block"), /build-log-phase\.mjs close/);
  const ship = readFileSync(join(PACK, "skills/ravintio-ship/SKILL.md"), "utf8");
  const at = ship.indexOf("Fill the Summary table");
  assert.ok(at >= 0, "ship Step 3 has the Summary paragraph");
  assert.match(ship.slice(at, ship.indexOf("\n\n", at)), /build-log-phase\.mjs summary/);
});

test("req-003-init-folder: init creates a missing log folder", (t) => {
  const log = join(tempDir(t), "plan", "current", "build-log.md");
  const r = phase(log, ["init", "0000999-demo"], "2026-12-06T05:00:00Z");
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(log, "utf8"), /^# Build Log - 0000999-demo$/m);
});

test("req-001-line-check: a 30-word line breaks sentence-length, exits 2, and leaves the log byte-identical", (t) => {
  const log = join(tempDir(t), "build-log.md");
  assert.equal(phase(log, ["init", "0000999-demo"], "2026-12-06T05:00:00Z").status, 0);
  assert.equal(phase(log, ["open", "0", "--skills", "x"], "2026-12-06T05:00:01Z").status, 0);
  const before = readFileSync(log, "utf8");
  const longLine = `${Array(30).fill("plain").join(" ")}.`;
  const r = phase(log, ["line", longLine], "2026-12-06T05:00:09Z");
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /sentence-length/);
  assert.equal(readFileSync(log, "utf8"), before);
});
