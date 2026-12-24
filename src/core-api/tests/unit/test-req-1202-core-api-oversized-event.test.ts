import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { ApiEvent } from "@svix-webhooks-experiment/api-events";
import type {
  PutEventsClient,
  PutEventsEntry,
  PutEventsResult,
} from "../../src/events/client.js";
import { createOutbox, type EventLog } from "../../src/events/outbox.js";

const busName = "core-api-test-bus";
const AWS_LIMIT = 262_144;
const DROP_MESSAGE = "event dropped, entry over 262144 bytes";

/** The AWS rule, written apart from the code under test: UTF-8 bytes of Source, DetailType, Detail, plus 14. */
function awsSize(entries: PutEventsEntry[]): number {
  return entries.reduce(
    (sum, entry) =>
      sum +
      Buffer.byteLength(entry.Source, "utf8") +
      Buffer.byteLength(entry.DetailType, "utf8") +
      Buffer.byteLength(entry.Detail, "utf8") +
      14,
    0,
  );
}

/** A fake client that records each call and refuses a call over 262,144 counted bytes, as AWS does. */
function sizeCheckingClient(): PutEventsClient & {
  calls: PutEventsEntry[][];
  attempts: number;
} {
  const calls: PutEventsEntry[][] = [];
  const client = {
    calls,
    attempts: 0,
    async putEvents(entries: PutEventsEntry[]): Promise<PutEventsResult> {
      client.attempts += 1;
      if (awsSize(entries) > AWS_LIMIT) {
        throw new Error(
          "ValidationException: Total size of the entries in the request is over the limit.",
        );
      }
      calls.push(entries.map((entry) => ({ ...entry })));
      return {
        FailedEntryCount: 0,
        Entries: entries.map(() => ({ EventId: randomUUID() })),
      };
    },
  };
  return client;
}

interface LogLine {
  level: "info" | "error";
  fields: object;
  message: string;
}

function capturedLog(): EventLog & { lines: LogLine[] } {
  const lines: LogLine[] = [];
  return {
    lines,
    info(fields: object, message: string) {
      lines.push({ level: "info", fields, message });
    },
    error(fields: object, message: string) {
      lines.push({ level: "error", fields, message });
    },
  };
}

const noSleep = async () => {};

function paddedEvent(pad: string, id: string = randomUUID()): ApiEvent {
  return {
    id,
    type: "product.deleted",
    occurredAt: new Date().toISOString(),
    data: { id: randomUUID(), pad },
  } as unknown as ApiEvent;
}

const entryOf = (event: ApiEvent): PutEventsEntry => ({
  Source: "core-api",
  DetailType: event.type,
  Detail: JSON.stringify(event),
  EventBusName: busName,
});

/** An event whose entry counts exactly `size` bytes. */
function eventOfSize(size: number): ApiEvent {
  const probe = paddedEvent("");
  const pad = "p".repeat(size - awsSize([entryOf(probe)]));
  return {
    ...probe,
    data: { ...(probe.data as object), pad },
  } as unknown as ApiEvent;
}

const detailIds = (call: PutEventsEntry[]) =>
  call.map((entry) => (JSON.parse(entry.Detail) as ApiEvent).id);

function setup() {
  const client = sizeCheckingClient();
  const log = capturedLog();
  const outbox = createOutbox({
    client,
    busName,
    log,
    maxTries: 5,
    sleep: noSleep,
  });
  return { client, log, outbox };
}

describe("req-1202-core-api-oversized-event: the outbox drops an oversized entry as it arrives", () => {
  it("AC-1: an oversized entry drops at once, with one error line and no call", async () => {
    const { client, log, outbox } = setup();
    const oversized = eventOfSize(AWS_LIMIT + 1);
    expect(awsSize([entryOf(oversized)])).toBe(AWS_LIMIT + 1);

    outbox.enqueue(oversized);
    expect(outbox.size()).toBe(0);
    await outbox.flush();

    expect(client.attempts).toBe(0);
    expect(client.calls).toHaveLength(0);
    const errors = log.lines.filter((line) => line.level === "error");
    expect(errors).toEqual([
      {
        level: "error",
        fields: {
          eventId: oversized.id,
          eventType: oversized.type,
          size: AWS_LIMIT + 1,
        },
        message: DROP_MESSAGE,
      },
    ]);
    await outbox.close();
  });

  it("AC-2: the other events still publish in write order, and no line holds the body", async () => {
    const { client, log, outbox } = setup();
    const first = paddedEvent("");
    const oversized = eventOfSize(AWS_LIMIT + 1);
    const second = paddedEvent("");

    outbox.enqueue(first);
    outbox.enqueue(oversized);
    outbox.enqueue(second);
    await outbox.flush();

    expect(client.attempts).toBe(1);
    expect(client.calls.map(detailIds)).toEqual([[first.id, second.id]]);
    const oversizedDetail = entryOf(oversized).Detail;
    for (const line of log.lines) {
      expect(JSON.stringify(line)).not.toContain(oversizedDetail);
      expect(JSON.stringify(line)).not.toContain("p".repeat(1000));
    }
    expect(
      log.lines.filter((line) => line.message === DROP_MESSAGE),
    ).toHaveLength(1);
    await outbox.close();
  });

  it("AC-3: an entry at the limit still sends", async () => {
    const { client, log, outbox } = setup();
    const atLimit = eventOfSize(AWS_LIMIT);
    expect(awsSize([entryOf(atLimit)])).toBe(AWS_LIMIT);

    outbox.enqueue(atLimit);
    await outbox.flush();

    expect(client.calls.map(detailIds)).toEqual([[atLimit.id]]);
    expect(log.lines.filter((line) => line.message === DROP_MESSAGE)).toEqual(
      [],
    );
    await outbox.close();
  });

  it("the dropped event does not count against the outbox capacity", async () => {
    const client = sizeCheckingClient();
    const log = capturedLog();
    const outbox = createOutbox({
      client,
      busName,
      log,
      capacity: 1,
      sleep: noSleep,
    });
    const small = paddedEvent("");

    outbox.enqueue(small);
    outbox.enqueue(eventOfSize(AWS_LIMIT + 1));
    await outbox.flush();

    expect(client.calls.map(detailIds)).toEqual([[small.id]]);
    expect(
      log.lines.filter((line) => line.message.includes("outbox full")),
    ).toEqual([]);
    await outbox.close();
  });
});
