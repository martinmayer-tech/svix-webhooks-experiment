---
title: "Verification Report - 0000065-endpoint-control"
summary: "A partner changed its endpoint, rotated the secret, and turned the endpoint on, on a real Svix server."
---
# Verification Report - 0000065-endpoint-control

## What ran

- The agent started the portal on a spare port, against real Svix v1.105.0, with a local receiver that logged each delivery.
- It sent API calls as two partners, and clicked through the page in Chromium.
- The end-to-end spec ran `core-api`, the dispatcher, the portal, and two real receivers.
- The system specs and unit tests ran in a clean clone.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2401 AC-1 changed | live call, unit, system | verified | The reply showed the new URL, and the next delivery went there |
| REQ-2401 AC-2 refused | live call, unit | verified | An empty body gave 400, and another partner got 404. Unit tests cover the private host and the unknown field |
| REQ-2401 AC-3 no leak | live call, unit, system | verified | A new URL without `auth` gave 400. The new URL then got the new header only |
| REQ-2402 AC-1 rotated | live call, system | verified | The next delivery held two signatures, and each secret passed the check |
| REQ-2402 AC-2 refused | live call, unit, system | verified | The eleventh rotation gave 409 and kept the secret. Another partner got 404 |
| REQ-2403 AC-1 on | page, system | verified | A click turned the endpoint on, and the next event arrived |
| REQ-2403 AC-2 refused | unit | verified | A private address and a missing header each gave 409, and the endpoint stayed off |
| REQ-2403 AC-3 foreign | live call, unit | verified | The reply was 404, and the endpoint kept its state |
| REQ-2404 AC-1 change | system | verified | The list showed the new values, and the form registered a new endpoint after it |
| REQ-2404 AC-2 secret | page, system | verified | The page named the endpoint and the 24 hours |
| REQ-2404 AC-3 turn on | page, system | verified | The mark went away after the click |
| REQ-2405 AC-1 overlap | system | verified | The receiver with the old secret accepted the event |
| REQ-2405 AC-2 move | system | verified | The second receiver accepted the event, and each event had one attempt |

The two cases of REQ-2403 AC-2 ran in-process with a fake Svix. No live run observed them.

## Not verifiable

- When Svix turns an endpoint off by itself. A probe with a short limit never saw it.
- Svix on AWS, and a receiver on the public internet. This session uses no AWS account.
