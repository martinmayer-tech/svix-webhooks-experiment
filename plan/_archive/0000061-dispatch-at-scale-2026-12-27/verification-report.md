---
title: "Verification Report - 0000061-dispatch-at-scale"
summary: "The dispatch delay measured at six loads against a real Svix server, and the clean-up checked over five suites."
---
# Verification Report - 0000061-dispatch-at-scale

## What ran

- The load spec ran at six loads, twice each, against Svix v1.105.0 in Docker.
- A scratch script gave each partner an endpoint and timed the webhook arrival.
- A proxy added 20 ms to each Svix call.
- The agent made one Svix application, ran the five suites that use Svix, and listed the applications after each one.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2001 AC-1 cap | unit | verified | The peak was 5, 1, and 32 for those limits |
| REQ-2001 AC-2 setting | unit | verified | Six bad values stopped the start |
| REQ-2002 AC-1 target | CLI | verified | 100 partners at 5 events a second gave a p95 of 87 ms |
| REQ-2002 AC-2 docs | CLI | verified | The command in the README ran and printed the p95 |
| REQ-2003 AC-1 clean-up | CLI | verified | One application before, and the same one after each suite |

## Not verifiable

- A Svix server on another host. The proxy stands in for the network.
