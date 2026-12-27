---
title: "Verification Report - 0000059-tls"
summary: "Each acceptance criterion checked against running services over TLS, with a real Svix server and in Chromium."
---
# Verification Report - 0000059-tls

## What ran

- The agent ran the code blocks of the receiver check in `docs/mac-run-guide.md` on Linux. Svix v1.105.0 ran in Docker from the Compose files.
- A second script started the receiver, sent `SIGHUP` and `SIGTERM`, and checked the certificate with `openssl s_client`.
- The site system spec started a receiver, a BFF, and a site on `0.0.0.0` with a certificate, then drove Chromium.
- The agent ran each test of a refusal on the old code first, and it failed there.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-1801 AC-1 clear text beyond loopback | CLI | verified | A receiver on `0.0.0.0` with no certificate exited 1 and named both settings |
| REQ-1801 AC-2 bad pair | CLI | verified | Each service exited 1 for a bad pair. The line held no path |
| REQ-1802 AC-1 same service | HTTP API | verified | The receiver stored a Svix delivery over TLS. TLS 1.1 and plain HTTP got no reply |
| REQ-1802 AC-2 reload | CLI | verified | `SIGHUP` logged a reload, and the next connection verified |
| REQ-1802 AC-3 stop | socket | verified | A socket that never started TLS closed within 2 s of the stop |
| REQ-1803 AC-1 clear text out | CLI | verified | Each URL setting refused a remote `http` host and named the setting only |
| REQ-1803 AC-2 redirect | HTTP API | verified | The BFF gave 502, both Svix clients failed the call, and the second host got no request |
| REQ-1804 AC-1 page over TLS | browser | verified | The page showed the delivered event, and each browser call used `https` |
| REQ-1804 AC-2 unknown authority | HTTP API | verified | The BFF gave 502, and the receiver logged no request |

## Not verifiable

None in this session. The Mac guide covers Docker Desktop, Safari, and Chrome on macOS.
