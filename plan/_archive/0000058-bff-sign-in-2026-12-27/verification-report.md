---
title: "Verification Report - 0000058-bff-sign-in"
summary: "Each acceptance criterion checked against running services over HTTP and in Chromium."
---
# Verification Report - 0000058-bff-sign-in

## What ran

- The agent started a receiver and a BFF with `node --import tsx src/server.ts`. A script sent raw HTTP to the BFF, then stopped both.
- The site system specs start a real receiver, a real BFF, and the site, then drive Chromium.
- The agent ran each new test on the old code first, and each one that states new behaviour failed there.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-1701 AC-1 token check | HTTP API | verified | No token gave 401, and the right one gave 200 with the summary |
| Brief AC-2, REQ-1701 AC-2 failure limit | HTTP API | verified | 30 wrong tokens gave 20 replies of 401 and 10 of 429. The right token then got 429, and `/health` gave 200. |
| REQ-1701 AC-3 preflight | browser | verified | The page reads the BFF from another origin with its token |
| Brief AC-3, REQ-1702 AC-1 foreign name | HTTP API, browser | verified | `evil.example` and an empty `Host` gave 421. In Chromium, a page on a name that moved to `127.0.0.1` read nothing |
| REQ-1702 AC-2 accepted names | HTTP API | verified | `localhost` and a listed name gave 200 |
| REQ-1702 AC-3 settings | CLI | verified | A start with no token setting exited 1 with a line that names the variable |
| Brief AC-4, REQ-1703 AC-1 and AC-2 page | browser | verified | The page showed no data before sign-in, after sign-out, or after a 401 |
| Brief AC-5, REQ-1703 AC-3 no trace | browser, CLI | verified | No URL, browser store, or reply held the token. No log line of the live run held it |

## Not verifiable

None in this session. The Mac guide covers Safari and Chrome on macOS.
