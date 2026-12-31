---
title: "Verification Report - 0000064-delivery-log-and-replay"
summary: "A partner found and repaired failed deliveries on the page, on a real Svix server."
---
# Verification Report - 0000064-delivery-log-and-replay

## What ran

- The end-to-end spec started the portal, `core-api`, and the dispatcher, with no receiver.
- The partner saw the failed attempt on the page, started the receiver, retried, and sent a test event.
- The portal specs ran against real Svix v1.105.0 and Chromium.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2301 AC-1 read | unit, system | verified | The log showed status 500 and the response text |
| REQ-2301 AC-2 pages | unit, system | verified | 45 attempts showed once over three pages |
| REQ-2301 AC-3 foreign | unit | verified | Four routes gave 404, and Svix sent nothing |
| REQ-2302 AC-1 again | unit, system | verified | The endpoint got the same `svix-id` twice |
| REQ-2302 AC-2 refused | unit, system | verified | A disabled endpoint gave 409, and an unknown message 404 |
| REQ-2303 AC-1 failed only | system | verified | The endpoint got the failed event and not the other |
| REQ-2303 AC-2 bad date | unit | verified | Each reply was 400 and named `since` |
| REQ-2303 AC-3 too often | unit, system | verified | The second replay gave 429 with `Retry-After` |
| REQ-2304 AC-1 examples | unit | verified | All 11 examples passed their schemas |
| REQ-2304 AC-2 send | unit, system | verified | One of two endpoints got the event |
| REQ-2304 AC-3 not subscribed | unit | verified | The reply was 400 and named `eventType` |
| REQ-2305 AC-1 log | system | verified | Markup showed as text, and no image loaded |
| REQ-2305 AC-2 actions | system | verified | The page confirmed each action |
| REQ-2306 AC-1 repair | system | verified | The receiver held the lost event after the retry |
| REQ-2306 AC-2 test | system | verified | The receiver accepted the order test event |

## Not verifiable

- Svix on AWS, and a receiver on the public internet. This session uses no AWS account.
