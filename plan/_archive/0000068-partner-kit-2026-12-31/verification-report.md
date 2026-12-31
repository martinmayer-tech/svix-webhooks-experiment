---
title: "Verification Report - 0000068-partner-kit"
summary: "A fresh agent reached a verified webhook in 43 seconds from the page and a token alone."
---
# Verification Report - 0000068-partner-kit

## What ran

- The four samples ran as programs, and the Svix library signed each delivery.
- A browser followed the quick start with each sample, on a real Svix server.
- A fresh agent got the page and a token, and nothing else.
- The hosting proof ran the invite steps of the deploy guide.
- The unit and system tests ran in a clean clone.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2801 AC-1 catalogue | unit | verified | Each of the 11 events shows every field of its example, and each example passes the validator |
| REQ-2801 AC-2 files | unit | verified | Every local link got 200 or names a heading. Six other names got 404 |
| REQ-2801 AC-3 safe page | unit | verified | The policy header came, and the page holds no script |
| REQ-2802 AC-1 good deliveries | unit | verified | 204 in every language, also with two signatures and with a chunked body |
| REQ-2802 AC-2 bad deliveries | unit | verified | 401 for ten wrong deliveries, seven wrong times, and three missing headers |
| REQ-2802 AC-3 repeats | unit | verified | 40 rounds of six deliveries at the same moment, each handled once |
| REQ-2802 AC-4 known signature | unit | verified | The rule on the page gives the signature of the Svix library |
| REQ-2803 AC-1 quick start | system | verified | Each sample reported a right signature, and the log showed `delivered` |
| REQ-2803 AC-2 wrong secret | system | verified | The log showed 401, and the repair of the page worked |
| REQ-2803 AC-3 time | trial | verified | 43 seconds with the Python sample. The agent then wrote its own receiver from the signature section alone |

## More checks

- Five new cases failed on the samples as they were before the review.
- One broken check in each sample made its cases fail.
- Each sample ran on the oldest version that the page names: Node 18, Python 3.9, PHP 8.0, and Java 17.
- A stalled request to the Java sample closed after 11 seconds.

## Not verifiable

- The tunnel step. The cloud session has no tunnel, so the trial used a loopback address. The Mac guide holds the check.
- A person can take longer than an agent. The trial shows that no step is missing, not how fast a person is.
- The samples on Windows and on macOS.
