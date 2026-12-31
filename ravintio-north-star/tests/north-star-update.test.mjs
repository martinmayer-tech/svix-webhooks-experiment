// Setup adds the goal queue and offers the fast speed (feature 0000105, ADR-0080).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK, runScript, tempDir } from "./helpers.mjs";

const SCRIPT = "scripts/north-star-update.mjs";
const lib = () => import("../scripts/north-star-update.mjs");

const north = ({ speed = 'speed: "standard"', status = "active", queue = "" } = {}) =>
  `---\ntitle: "North Star"\nstatus: "${status}"\n${speed ? `${speed}\n` : ""}---\n# North Star\n\n## Goal\n\nBuild a board.\n\n${queue}## Limits\n\nNone.\n\n## Quality bar\n\nPack defaults\n`;

const QUEUE = "## Next goals\n\nNone.\n\n";
const OFFER = /speed is standard.*fast.*speed: "fast".*plan\/north-star\.md/;

function repo(t, text) {
  const dir = tempDir(t);
  mkdirSync(join(dir, "plan"));
  const path = join(dir, "plan/north-star.md");
  if (text !== undefined) writeFileSync(path, text);
  const run = () => runScript(SCRIPT, ["--root", dir]);
  return { dir, path, run, read: () => readFileSync(path, "utf8") };
}

test("req-001-complete-update: the section follows Goal and every other byte stays", (t) => {
  const r = repo(t, north({ speed: 'speed: "fast"' }));
  const out = r.run();
  assert.equal(out.status, 0, out.stderr);
  assert.equal(r.read(), north({ speed: 'speed: "fast"', queue: QUEUE }));
  assert.match(out.stdout, /added "## Next goals"/);
  assert.match(out.stdout, /commit/i);
});

test("req-001-complete-update: a second run changes nothing", (t) => {
  const r = repo(t, north({ speed: 'speed: "fast"' }));
  r.run();
  const first = r.read();
  const out = r.run();
  assert.equal(out.status, 0, out.stderr);
  assert.equal(r.read(), first);
  assert.doesNotMatch(out.stdout, /added|commit/i);
});

test("req-001-complete-update: CRLF, a BOM, and a missing final newline stay", async (t) => {
  const crlf = (s) => `\u{FEFF}${s.replace(/\n/g, "\r\n")}`;
  const r = repo(t, crlf(north({ speed: 'speed: "fast"' })));
  r.run();
  assert.equal(r.read(), crlf(north({ speed: 'speed: "fast"', queue: QUEUE })));

  const { addNextGoals } = await lib();
  assert.equal(addNextGoals("# N\n\n## Goal\n\nBuild."), "# N\n\n## Goal\n\nBuild.\n\n## Next goals\n\nNone.");
  assert.equal(addNextGoals("## Goal\r\n\r\nBuild.\r\n"), "## Goal\r\n\r\nBuild.\r\n\r\n## Next goals\r\n\r\nNone.\r\n");
  assert.equal(addNextGoals("## Goal\nBuild.\n## Limits\n"), "## Goal\nBuild.\n\n## Next goals\n\nNone.\n\n## Limits\n");
});

test("req-001-complete-update: bytes that are not UTF-8 stay", (t) => {
  const bytes = (queue) => Buffer.concat([
    Buffer.from("## Goal\n\nCaf"), Buffer.from([0xe9]), Buffer.from(`.\n\n${queue}## Limits\n`),
  ]);
  const r = repo(t, bytes(""));
  r.run();
  assert.deepEqual(readFileSync(r.path), bytes(QUEUE));
});

test("req-001-complete-update: headings inside a code fence are ignored", async () => {
  const { addNextGoals } = await lib();
  const goal = "## Goal\n\n````md\n## Next goals\n```\n## Limits\n````\n\n";
  assert.equal(addNextGoals(`${goal}## Limits\n`), `${goal}${QUEUE}## Limits\n`);
  assert.equal(addNextGoals("~~~\n## Goal\n~~~\n"), null);
  // A fence with no end would swallow the new section, so nothing changes.
  assert.equal(addNextGoals("## Goal\n\n```\nBuild.\n"), null);
});

test("req-001-complete-update: no Goal heading changes nothing and says so", (t) => {
  const text = north({ speed: 'speed: "fast"' }).replace("## Goal", "## Aim");
  const r = repo(t, text);
  const out = r.run();
  assert.equal(out.status, 0, out.stderr);
  assert.equal(r.read(), text);
  assert.match(out.stdout, /no "## Goal"/);
});

test("req-001-complete-update: a missing file, a link, or a folder exits 0", (t) => {
  const missing = repo(t);
  let out = missing.run();
  assert.equal(out.status, 0, out.stderr);
  assert.equal(out.stdout.trim().split("\n").length, 1);
  assert.ok(!existsSync(missing.path));

  mkdirSync(missing.path);
  out = missing.run();
  assert.equal(out.status, 0, out.stderr);

  const linked = repo(t);
  const target = join(linked.dir, "real.md");
  writeFileSync(target, north());
  symlinkSync(target, linked.path);
  out = linked.run();
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /link/);
  assert.equal(readFileSync(target, "utf8"), north());
});

test("req-001-complete-update: standard without a terminal prints the offer and changes nothing", (t) => {
  for (const speed of ['speed: "standard"', "speed: quick", ""]) {
    const text = north({ speed, queue: QUEUE });
    const r = repo(t, text);
    const out = r.run();
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, OFFER, speed);
    assert.equal(r.read(), text);
  }
  const bare = "## Goal\n\nBuild.\n\n## Next goals\n\nNone.\n";
  const r = repo(t, bare);
  assert.match(r.run().stdout, OFFER);
  assert.equal(r.read(), bare);
});

test("req-001-complete-update: a piped yes is not consent", (t) => {
  const text = north({ queue: QUEUE });
  const r = repo(t, text);
  const out = spawnSync(process.execPath, [join(PACK, SCRIPT), "--root", r.dir], { input: "y\n", encoding: "utf8" });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, OFFER);
  assert.equal(r.read(), text);
});

test("req-001-complete-update: setFast sets a standard or missing speed", async () => {
  const { setFast, speedOf } = await lib();
  const fast = north({ speed: 'speed: "fast"' });
  assert.equal(setFast(north()), fast);
  assert.equal(setFast(north({ speed: "speed: standard # for now" })), fast);
  assert.equal(setFast(north({ speed: "" })), fast);
  assert.equal(setFast(north().replace(/\n/g, "\r\n")), fast.replace(/\n/g, "\r\n"));
  assert.equal(setFast("## Goal\n\nspeed: standard\n"), "## Goal\n\nspeed: standard\n");
  assert.equal(speedOf(fast), "fast");
  assert.equal(speedOf(north({ speed: "speed: 'fast'" })), "fast");
  assert.equal(speedOf(north({ speed: "" })), "standard");
  // Only the front matter counts.
  assert.equal(speedOf(`${north({ speed: "" })}speed: fast\n`), "standard");
});

test("req-001-complete-update: fast prints no offer", (t) => {
  const r = repo(t, north({ speed: "speed: fast", queue: QUEUE }));
  const out = r.run();
  assert.equal(out.status, 0, out.stderr);
  assert.doesNotMatch(out.stdout, /standard|Set speed/);
});

test("req-001-complete-update: an achieved status stays", async (t) => {
  const r = repo(t, north({ status: "achieved" }));
  r.run();
  assert.equal(r.read(), north({ status: "achieved", queue: QUEUE }));
  const { setFast } = await lib();
  assert.match(setFast(r.read()), /^status: "achieved"$/m);
});

test("req-001-complete-update: both setup files run the script with no pipe", () => {
  for (const name of ["setup.sh", "setup.ps1"]) {
    const calls = readFileSync(join(PACK, name), "utf8").split(/\r?\n/).filter((l) => l.includes("north-star-update.mjs"));
    assert.equal(calls.length, 1, name);
    const call = calls[0].replace("command -v node >/dev/null 2>&1", "").replace(/\|\|/g, "");
    assert.doesNotMatch(call, /[|>]/, name);
  }
});

test("req-001-complete-update: an update from an older pack gets the section", { skip: process.platform === "win32" }, (t) => {
  const dir = tempDir(t);
  const pack = join(dir, "ravintio-north-star");
  cpSync(PACK, pack, { recursive: true });
  rmSync(join(pack, SCRIPT), { force: true });
  mkdirSync(join(dir, "plan"));
  writeFileSync(join(dir, "plan/north-star.md"), north({ status: "achieved" }));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.test",
    GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.test",
  };
  for (const args of [["init", "-q"], ["add", "-A"], ["commit", "-q", "--no-verify", "-m", "start"]]) {
    execFileSync("git", ["-C", dir, ...args], { env });
  }
  const out = spawnSync("bash", [join(pack, "setup.sh"), "claude-code", "--update", PACK], { cwd: dir, env, encoding: "utf8" });
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, OFFER);
  assert.equal(readFileSync(join(dir, "plan/north-star.md"), "utf8"), north({ status: "achieved", queue: QUEUE }));
});
