// req-001-message-times: the Stop hook checks the time on every message of a turn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { PACK, runHook, tempDir } from "./helpers.mjs";

const HOOK = "hooks/enforcement/check-reply-prefix.mjs";
const LOOP = "hooks/enforcement/loop-continue.mjs";
const GOOD = "05:13 Supervise: Complete: merged PR 5.";

// A local timestamp at 05:13, so the test does not depend on the time zone.
const at = (h, m) => new Date(2026, 11, 28, h, m, 5).toISOString();
const prompt = (text, extra = {}) => ({ type: "user", timestamp: at(5, 0), message: { role: "user", content: text }, ...extra });
const toolResult = () => ({ type: "user", timestamp: at(5, 1), message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t", content: "ok" }] } });
const says = (id, text, h = 5, m = 13, model = "claude-opus-5-6") => ({ type: "assistant", timestamp: at(h, m), message: { id, role: "assistant", model, content: [{ type: "text", text }] } });
const calls = (id) => ({ type: "assistant", timestamp: at(5, 13), message: { id, role: "assistant", model: "claude-opus-5-6", content: [{ type: "tool_use", id: "t", name: "Bash", input: {} }] } });

function stop(t, { active = true, north = true, reply = GOOD, entries = [] } = {}) {
  const dir = tempDir(t);
  const files = { "transcript.jsonl": entries.map((e) => JSON.stringify(e)).join("\n") };
  if (active) files["plan/.orchestrator-active"] = "x";
  if (north) files["plan/north-star.md"] = "---\nstatus: \"achieved\"\n---\n";
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
  const r = runHook(HOOK, { cwd: dir, last_assistant_message: reply, transcript_path: join(dir, "transcript.jsonl") }, { cwd: dir, env: { RAVINTIO_REPLY_CLOCK: "05:13" } });
  assert.equal(r.status, 0);
  const log = join(dir, "plan/.prefix-misses.log");
  return { message: r.stdout.trim() ? JSON.parse(r.stdout).systemMessage : "", log: existsSync(log) ? readFileSync(log, "utf8") : "" };
}

test("req-001-message-times: a prefix with no time draws a time warning", (t) => {
  const r = stop(t, { reply: "Supervise: Complete: merged PR 5." });
  assert.match(r.message, /Reply time check/);
  assert.match(r.message, /has no time/);
  assert.match(r.log, / time: Supervise/);
});

test("req-001-message-times: between runs the hook checks the time and not the prefix", (t) => {
  assert.match(stop(t, { active: false, reply: "The PR is merged." }).message, /has no time/);
  assert.equal(stop(t, { active: false, reply: "05:13 The PR is merged." }).message, "");
  assert.match(stop(t, { active: false, reply: "04:02 The PR is merged." }).message, /but the clock reads 05:13/);
});

test("req-001-message-times: a repo with no north star and no run stays silent", (t) => {
  assert.equal(stop(t, { active: false, north: false, reply: "Done." }).message, "");
});

test("req-001-message-times: a mid-turn message with no time draws one warning with the count", (t) => {
  const r = stop(t, { entries: [prompt("go"), says("a", "Reading the hooks now."), calls("a"), toolResult(), says("b", "Next, the tests."), calls("b"), toolResult(), says("c", GOOD)] });
  assert.match(r.message, /2 mid-turn messages/);
  assert.match(r.message, /Reading the hooks now/);
  assert.equal(r.log.trim().split("\n").length, 1);
  assert.match(r.log, / mid-turn: Reading/);
});

test("req-001-message-times: a mid-turn time is checked against its own timestamp", (t) => {
  assert.equal(stop(t, { entries: [prompt("go"), says("a", "03:40 P2 Implement: Starting: x", 3, 41), calls("a"), says("c", GOOD)] }).message, "");
  assert.match(stop(t, { entries: [prompt("go"), says("a", "03:40 P2 Implement: Starting: x", 4, 10), calls("a"), says("c", GOOD)] }).message, /1 mid-turn message /);
});

test("req-001-message-times: earlier turns, synthetic records, and later blocks of one message do not count", (t) => {
  const old = [prompt("one"), says("z", "No time here."), calls("z")];
  assert.equal(stop(t, { entries: [...old, prompt("two"), says("c", GOOD)] }).message, "");
  assert.equal(stop(t, { entries: [...old, prompt("Stop hook feedback:\nx", { isMeta: true }), says("c", GOOD)] }).message, "");
  assert.match(stop(t, { entries: [...old, prompt("Base directory for this skill", { isMeta: true }), says("c", GOOD)] }).message, /mid-turn/);
  assert.equal(stop(t, { entries: [prompt("go"), says("s", "x", 5, 13, "<synthetic>"), says("a", GOOD), says("a", "More text."), calls("a"), says("c", GOOD)] }).message, "");
});

test("req-001-message-times: Markdown marks around the time and the prefix are ignored", (t) => {
  for (const reply of ["`05:13 Supervise: Complete: x`", "05:13 `Supervise:` Complete: x", "**05:13 Supervise: Complete:** x"]) {
    assert.equal(stop(t, { reply }).message, "", reply);
  }
});

test("req-001-message-times: loop-continue passes a Blocked line in Markdown marks", (t) => {
  const dir = tempDir(t);
  mkdirSync(join(dir, "plan"));
  writeFileSync(join(dir, "plan/north-star.md"), '---\nstatus: "active"\n---\n');
  writeFileSync(join(dir, "plan/roadmap.md"), "| 1 | 0000001-x | X | y | active | - |\n");
  const run = (reply) => runHook(LOOP, { cwd: dir, last_assistant_message: reply }, { cwd: dir }).stdout.trim();
  assert.equal(run("`05:13 P3 Validate: Blocked: x`"), "");
  assert.equal(run("05:13 `P3 Validate:` Blocked: x"), "");
  assert.notEqual(run("`05:13 P3 Validate: Complete: x`"), "");
});

test("req-001-message-times: the boot template asks for the time on every message", () => {
  assert.match(readFileSync(join(PACK, "templates/standard-boot.md"), "utf8"), /Begin every message, mid-turn ones too, with the time/);
});
