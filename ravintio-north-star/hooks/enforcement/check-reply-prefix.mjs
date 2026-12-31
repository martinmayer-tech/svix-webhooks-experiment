#!/usr/bin/env node
/**
 * Stop hook: reply prefix check (feature 0000200, REQ-003, ADR-002).
 *
 * Checks that the final reply in an active run starts with a valid phase or
 * stage prefix. A miss warns the human and adds one line to the miss log, so
 * the human can measure how often the rule fails.
 *
 * The final reply is payload.last_assistant_message when it is a string with
 * text. Otherwise the hook reads the transcript and takes the last assistant
 * message when it follows the last user prompt and has no tool_use block. If
 * it finds none, it rereads up to 4 times, waiting RAVINTIO_PREFIX_REREAD_MS
 * (default 250) between reads. If it still finds none, it exits silently.
 *
 * A reply may lead with the local time as hh:mm and a space, before the
 * prefix (feature 0000388, REQ-001). A time without a prefix is a miss.
 *
 * The hook compares that time with the local clock (feature 0000468, ADR-0305).
 * It takes the shorter way round the day. A difference over 2 minutes is a
 * miss. RAVINTIO_REPLY_CLOCK (hh:mm) replaces the clock and
 * RAVINTIO_REPLY_MARGIN_MIN replaces the margin. A value that does not parse
 * leaves the default.
 *
 * The hook skips the check, with no log and no warning, when
 * RAVINTIO_INITIATIVE_STEP is not "1" and plan/.initiative-runner.lock exists
 * under the working directory (feature 0000388, ADR-001).
 *
 * Valid prefixes: P0 Discovery:, P1 Plan:, P2 Implement:, P3 Validate:,
 * P4 Ship:,
 * and Supervise:. The phase name "Validate and Accept" is not valid.
 *
 * A prefix is followed by a status: Starting, Resuming, Complete, Question,
 * Blocked, Skipped, Ready, or Restart. A word and colon after the prefix that
 * is none of these draws a Status check warning and a "status:" line in the
 * miss log (feature 0000499, ADR-0319). A prefix with no status is not checked. Question asks the human a question. Blocked marks an
 * exception stop. A Question line with no question mark draws a Question
 * check warning and a "question:" line in the miss log (feature 0000489,
 * ADR-0318). A word and colon after the prefix that is not Starting,
 * Resuming, Complete, Question, Blocked, Skipped, Ready, or Restart draws a
 * Status check warning and a "status:" line in the miss log (feature 0000499,
 * ADR-0319). A prefix with no status is not checked.
 *
 * Receives: JSON on stdin (Claude Code Stop payload) with last_assistant_message
 * and transcript_path (a JSONL file). Transcript content may be a string or an
 * array of { type: "text", text } blocks. The hook checks the first non-empty
 * line of the reply.
 *
 * Outputs: JSON { systemMessage: "<string>" } on stdout for a miss. The message
 * names the "Reply prefix check", quotes the first 40 characters of the reply,
 * names the session, and says the miss does not mean a run stopped, or
 * nothing otherwise. A miss also appends "<ISO timestamp> <first 80
 * characters of the reply>" to plan/.prefix-misses.log under payload.cwd
 * (else process.cwd()).
 *
 * A valid prefix with no time is a miss with a "time:" line in the log. The
 * hook also reads each message the agent sent mid-turn from the transcript. A
 * message needs a time within the margin of its own timestamp. The misses of a
 * turn draw one warning with the count and one "mid-turn:" line (feature
 * 0000100, ADR-0076). Markdown marks around the time and prefix do not count.
 *
 * When plan/.orchestrator-active is absent, the hook checks the times only. It
 * skips silently when plan/north-star.md is absent too.
 *
 * Always exits 0. The hook warns and never blocks a turn (ADR-002).
 */

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { readStdin } from "./read-stdin.mjs";

const VALID_PREFIXES = [
  "P0 Discovery:",
  "P1 Plan:",
  "P2 Implement:",
  "P3 Validate:",
  "P4 Ship:",
  "Supervise:",
];

const LOG_SNIPPET_LENGTH = 80;
const QUOTE_LENGTH = 40;
const TIME_RE = /^([0-2][0-9]):([0-5][0-9]) /;
const DEFAULT_MARGIN_MIN = 2;
const VALID_STATUSES = ["Starting", "Resuming", "Complete", "Question", "Blocked", "Skipped", "Ready", "Restart"];
const DAY_MIN = 24 * 60;
const CLOCK_RE = /^([0-2][0-9]):([0-5][0-9])$/;

// Minutes since midnight for the local clock, or the override when it parses.
function clockMinutes() {
  const given = CLOCK_RE.exec(process.env.RAVINTIO_REPLY_CLOCK ?? "");
  if (given) return Number(given[1]) * 60 + Number(given[2]);
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function marginMinutes() {
  const raw = process.env.RAVINTIO_REPLY_MARGIN_MIN ?? "";
  const parsed = /^[0-9]{1,4}$/.test(raw) ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) ? parsed : DEFAULT_MARGIN_MIN;
}

// Returns the clock as hh:mm when the reply time is over the margin, else null.
function offClock(timeMatch, clock = clockMinutes()) {
  const replied = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  const gap = Math.abs(replied - clock);
  const shorter = Math.min(gap, DAY_MIN - gap);
  if (shorter <= marginMinutes()) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(clock / 60) % 24)}:${pad(clock % 60)}`;
}

function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("\n");
  }
  return "";
}

function parseLine(line) {
  if (!line.trim()) return null;
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

function isToolResultOnly(content) {
  return (
    Array.isArray(content) &&
    content.length > 0 &&
    content.every((b) => b && b.type === "tool_result")
  );
}

// Returns the text of the last assistant message when it follows the last
// user prompt and holds no tool_use block. Returns null otherwise.
function finalReplyText(transcript) {
  const lines = transcript.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const entry = parseLine(lines[i]);
    if (!entry) continue;
    const message = entry.message ?? entry;
    const role = message?.role ?? entry.type;
    if (role === "user") {
      if (isToolResultOnly(message?.content)) continue;
      return null;
    }
    if (role !== "assistant") continue;
    const content = message?.content;
    if (Array.isArray(content) && content.some((b) => b && b.type === "tool_use")) return null;
    const text = textOf(content);
    return text.trim() ? text : null;
  }
  return null;
}

// Returns the first non-empty line without backticks, asterisks, and underscores.
function firstLineOf(text) {
  const line = text.split("\n").find((l) => l.trim() !== "") ?? "";
  return line.replace(/[`*_]/g, "").trimStart();
}

// True when a user entry starts the turn: a prompt, or the feedback of a Stop
// hook. A tool result and other harness text do not.
function startsTurn(entry) {
  const content = entry.message?.content;
  if (entry.type !== "user" || isToolResultOnly(content)) return false;
  return entry.isMeta !== true || textOf(content).startsWith("Stop hook feedback");
}

// Returns the text of each mid-turn message with no time or a wrong time. Only
// the first text block of a message counts, and the final reply does not.
function midTurnMisses(transcriptPath, finalReply) {
  if (typeof transcriptPath !== "string" || !existsSync(transcriptPath)) return [];
  let texts = [];
  let seen = new Set();
  for (const line of readFileSync(transcriptPath, "utf-8").split("\n")) {
    const entry = parseLine(line);
    if (!entry) continue;
    if (startsTurn(entry)) {
      texts = [];
      seen = new Set();
      continue;
    }
    if (entry.type !== "assistant" || entry.message?.model === "<synthetic>") continue;
    const text = textOf(entry.message?.content);
    const id = entry.message?.id;
    if (!text.trim() || seen.has(id)) continue;
    if (id !== undefined) seen.add(id);
    texts.push({ text, sent: new Date(entry.timestamp ?? NaN) });
  }
  if (texts.at(-1)?.text.trim() === finalReply.trim()) texts.pop();
  return texts
    .filter(({ text, sent }) => {
      const time = TIME_RE.exec(firstLineOf(text));
      if (!time) return true;
      if (Number.isNaN(sent.getTime())) return false;
      return offClock(time, sent.getHours() * 60 + sent.getMinutes()) !== null;
    })
    .map(({ text }) => text);
}

const snippetOf = (text) => text.trim().replace(/\s+/g, " ").slice(0, LOG_SNIPPET_LENGTH);
// eslint-disable-next-line no-control-regex
const quoteOf = (text) => snippetOf(text).replace(/[\x00-\x1f\x7f]/g, " ").slice(0, QUOTE_LENGTH);

// Appends one line to the miss log and keeps the log out of git.
function logMiss(cwd, kind, text) {
  try {
    const excludePath = join(cwd, ".git", "info", "exclude");
    if (existsSync(join(cwd, ".git", "info"))) {
      const held = existsSync(excludePath) ? readFileSync(excludePath, "utf-8") : "";
      if (!held.split("\n").includes("plan/.prefix-misses.log")) {
        appendFileSync(excludePath, (held === "" || held.endsWith("\n") ? "" : "\n") + "plan/.prefix-misses.log\n");
      }
    }
    appendFileSync(join(cwd, "plan", ".prefix-misses.log"), `${new Date().toISOString()} ${kind}${snippetOf(text)}\n`);
  } catch {
    // A log failure must not stop the warning.
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function findFinalReply(transcriptPath) {
  const parsed = Number.parseInt(process.env.RAVINTIO_PREFIX_REREAD_MS ?? "", 10);
  const interval = Number.isFinite(parsed) && parsed >= 0 ? parsed : 250;
  for (let attempt = 0; attempt <= 4; attempt++) {
    if (attempt > 0) await sleep(interval);
    if (typeof transcriptPath !== "string" || !existsSync(transcriptPath)) continue;
    const reply = finalReplyText(readFileSync(transcriptPath, "utf-8"));
    if (reply !== null) return reply;
  }
  return null;
}

// True when the line is a valid prefix followed by a word and colon outside the status list.
function isUnknownStatus(lead) {
  const prefix = VALID_PREFIXES.find((p) => lead.startsWith(p));
  if (!prefix) return false;
  const found = /^([A-Za-z]+):/.exec(lead.slice(prefix.length).trimStart());
  return found !== null && !VALID_STATUSES.includes(found[1]);
}

// True when the line is a valid prefix with the Question status and no question mark.
function isFalseQuestion(lead) {
  const prefix = VALID_PREFIXES.find((p) => lead.startsWith(p));
  if (!prefix) return false;
  const status = lead.slice(prefix.length).trimStart();
  return status.startsWith("Question:") && !lead.includes("?");
}

// Returns { kind, text } for a miss in the final reply, or null.
function finalMiss(reply, active, who) {
  const line = firstLineOf(reply);
  const time = TIME_RE.exec(line);
  const lead = line.replace(TIME_RE, "");
  const start = `the last reply in ${who} starts "${quoteOf(reply)}" `;
  const calm = "This does not mean a run stopped. ";
  if (active && !VALID_PREFIXES.some((p) => lead.startsWith(p))) {
    return { kind: "", text: `Reply prefix check: ${start}and has no valid prefix. ${calm}` +
      "Start every reply in an active run with hh:mm and one of: " + VALID_PREFIXES.join(" ") };
  }
  if (!time) {
    return { kind: "time: ", text: `Reply time check: ${start}and has no time. ${calm}Start every message with the local time as hh:mm.` };
  }
  const clock = offClock(time);
  if (clock !== null) {
    return { kind: "", text: `Reply time check: the last reply in ${who} starts with ${time[1]}:${time[2]} but the clock reads ${clock}. ${calm}` +
      "Take the time from the latest clock hook value or from date +%H:%M." };
  }
  if (!active) return null;
  if (isFalseQuestion(lead)) {
    return { kind: "question: ", text: `Question check: ${start}and its Question: line holds no question mark. ${calm}` +
      "Use Question: only to ask the human for the north star, and keep working while you wait on your own work." };
  }
  if (isUnknownStatus(lead)) {
    return { kind: "status: ", text: `Status check: ${start}and its status is not one of: ${VALID_STATUSES.join(", ")}. ${calm.trim()}` };
  }
  return null;
}

try {
  const input = JSON.parse(await readStdin());
  const cwd = input?.cwd ?? process.cwd();

  const active = existsSync(join(cwd, "plan", ".orchestrator-active"));
  if (!active && !existsSync(join(cwd, "plan", "north-star.md"))) process.exit(0);

  const isStep = process.env.RAVINTIO_INITIATIVE_STEP === "1";
  if (!isStep && existsSync(join(cwd, "plan", ".initiative-runner.lock"))) process.exit(0);

  const given = input?.last_assistant_message;
  const reply =
    typeof given === "string" && given.trim() ? given : await findFinalReply(input?.transcript_path);
  if (reply === null) process.exit(0);

  const who = isStep ? "step session" : "this session";
  const warnings = [];
  const miss = finalMiss(reply, active, who);
  if (miss) {
    logMiss(cwd, miss.kind, reply);
    warnings.push(miss.text);
  }
  const mid = midTurnMisses(input?.transcript_path, reply);
  if (mid.length > 0) {
    logMiss(cwd, "mid-turn: ", mid[0]);
    const count = mid.length === 1 ? "1 mid-turn message has" : `${mid.length} mid-turn messages have`;
    warnings.push(`Message time check: ${count} no time or a wrong time. The first starts "${quoteOf(mid[0])}". Start every message with the local time as hh:mm.`);
  }
  if (warnings.length === 0) process.exit(0);
  const systemMessage = warnings.map((w) => `[RAVINTIO] ${w}`).join("\n") + " The miss is logged to plan/.prefix-misses.log.";
  process.stdout.write(JSON.stringify({ systemMessage }));
  process.exit(0);
} catch {
  // Stop must never block a turn. Silent fallback (ADR-002).
  process.exit(0);
}
