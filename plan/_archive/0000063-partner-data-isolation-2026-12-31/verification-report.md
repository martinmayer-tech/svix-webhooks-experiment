---
title: "Verification Report - 0000063-partner-data-isolation"
summary: "Two partners, each with a key, an endpoint, and a receiver, proved apart on a real Svix server."
---
# Verification Report - 0000063-partner-data-isolation

## What ran

- The end-to-end spec made two partners in the portal and started `core-api` with a key for each.
- Each partner wrote through its own key. Real Svix v1.105.0 delivered to two receivers.
- A fresh reviewer ran 1,330 paired requests and 19 mutations.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2201 AC-1 create | unit | verified | Both replies held the `partnerId` |
| REQ-2201 AC-2 no owner | unit | verified | Each reply was 400 and named `partnerId` |
| REQ-2201 AC-3 email | unit | verified | Two partners shared an email, and a repeat within one got 409 |
| REQ-2202 AC-1 own records | unit, system | verified | Each partner saw its own totals |
| REQ-2202 AC-2 foreign records | unit | verified | Nine calls gave the reply of an unknown id |
| REQ-2202 AC-3 catalogue | unit | verified | Reads gave 200, and six writes gave 403 |
| REQ-2203 AC-1 bad entry | unit | verified | The process exited with 1 and showed no key |
| REQ-2203 AC-2 two keys | unit | verified | Both keys gave the same list |
| REQ-2204 AC-1 schema | unit | verified | The validator refused both events |
| REQ-2204 AC-2 emission | unit | verified | Each of the five types named the partner |
| REQ-2205 AC-1 owned | unit, system | verified | One application got the message |
| REQ-2205 AC-2 unknown partner | unit | verified | The queue dropped the event, with one error line |
| REQ-2205 AC-3 catalogue | unit, system | verified | Each application got one message |
| REQ-2206 AC-1 separate | system | verified | Each receiver held its own four events and none of the other |
| REQ-2206 AC-2 shared | system | verified | Both receivers held the product event |

## Not verifiable

- A real EventBridge bus and SQS queue. This session uses no AWS account.
- The changed Mac guide step. This session has no link to the Mac.
