---
title: "Backlog Entry: 0000055 - Close the round 4 open findings"
summary: "Test round 4 left two behaviours that no rule bounds yet: the site waits on a hung BFF, and a stop waits on keep-alive sockets."
status: "open"
priority: "low"
theme: "reliability"
---
# Backlog Entry: 0000055 - Close the round 4 open findings

**Source feature:** 0000050-test-round-4
**Source phase:** P3 Validate and Accept
**Deferral source:** discovered mid-flight
**Date filed:** 2026-12-25

---

## Problem

The round 4 probes found two behaviours that no requirement bounds:

- The site shows "Loading webhooks." for as long as the BFF stays hung. The page sets no fetch time limit.
- A request in flight at `SIGTERM` gets a keep-alive reply. The process then waits until the client closes its socket, up to the 72 s keep-alive limit. A `SIGKILL` after 10 s would lose the final trace flush.

## Suggested Action

- Give each page fetch a time limit, and show the fixed error text when it runs out.
- Close idle and in-flight sockets on a stop, for example with Fastify's `forceCloseConnections` option, and send `Connection: close` while the server closes.

## Observable condition

A hung BFF shows the error text within 10 s. Each service exits within 2 s of `SIGTERM` with a keep-alive client still connected.

## Why Deferred

No requirement sets either bound, and neither loses stored data. Round 5 owns the last hardening work (ADR-0016).
