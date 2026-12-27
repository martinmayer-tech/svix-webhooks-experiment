---
title: "Verification Report - 0000060-durable-outbox"
summary: "Each acceptance criterion checked against a running core-api, a fake bus, and a full disk."
---
# Verification Report - 0000060-durable-outbox

## What ran

- A system spec started `core-api` with no bus. Ten clients wrote until a `SIGKILL` stopped the process.
- The spec then started a fake bus and `core-api` again, and compared the arrived events with the answered writes.
- The reviewer's scripts ran on the repaired code, with a real 10 MB disk for the full-disk case.
- The end-to-end suites ran with a real Svix server.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-1901 AC-1 write and clean-up | unit | verified | The file held the event, then zero bytes |
| REQ-1901 AC-2 setting | unit | verified | Each bad path stopped the start with a fixed line |
| REQ-1901 AC-3 disk fault | CLI | verified | A full 10 MB disk recovered, and the file held all 64 events |
| REQ-1902 AC-1 crash | HTTP API | verified | Every answered write of at least 500 arrived once |
| REQ-1902 AC-2 damage | unit | verified | Seven damaged lines cost those lines only |
| REQ-1902 AC-3 second process | CLI | verified | A second process exited 1. A start after a `SIGKILL` worked |
| REQ-1903 AC-1 long outage | unit | verified | 20 failed calls lost no event, and no wait passed 30 s |
| REQ-1903 AC-2 refused entry | unit | verified | The bad event dropped after 5 calls, and the others arrived |
| REQ-1903 AC-3 stop | unit | verified | The next start got all 12 events |

## Not verifiable

- A power loss. The docs state the limit.
- A real EventBridge fault. The error codes come from AWS documentation.
