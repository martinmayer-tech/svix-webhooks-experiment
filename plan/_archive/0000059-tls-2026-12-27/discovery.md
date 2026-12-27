---
title: "Discovery - 0000059-tls"
summary: "Raw discovery-pass findings: what the orchestrator knew before the self-check began."
---
# Discovery - 0000059-tls

> Created at the start of discovery (P0), before the first self-check answer.
> Raw findings only. Decisions belong in `design.md`, the Q&A audit trail in `build-log.md`.

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | Nine components in `src/` beside the archives in `plan/_archive/` |
| Git pre-flight | `claude/ecstatic-hypatia-h904n8`, cut from `origin/main` at `6ffb628` after PR 20 merged |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.16.0`, policy `max-component-version`.
- Roadmap row 18: each service takes a certificate, and refuses to listen beyond loopback without one.
- Six services listen: `core-api`, `webhook-dispatcher`, `partner-portal`, `partner-receiver`, `partner-bff`, and `partner-site`. Each serves plain HTTP, and `HOST` takes any address.
- Three settings name a URL that carries a secret: `RECEIVER_URL`, `SVIX_SERVER_URL`, and `SITE_BFF_URL`. Each accepts `http` for any host.
- Each service keeps its own copy of a shared rule (ADR-0032).
- The Mac guide binds the receiver to `0.0.0.0` over plain HTTP, so that Svix in a container reaches it.

## Probes

`probe.mts` in the scratchpad ran Fastify with a local certificate on 2026-12-27:

| Probe | Result |
|-------|--------|
| A stop with an idle TLS socket | Closed in 250 ms |
| A stop with a TCP socket that never starts TLS | Not closed after 11 s. ADR-0041 allows 8 s |
| Plain HTTP sent to the TLS port | The socket closed with no reply |
| `HTTP/1.1` with no `Host` over TLS | Reached the app, as over HTTP |
| Svix server v1.105.0 | Links OpenSSL and names `SSL_CERT_FILE`, so it can trust a private certificate |

## Environment probes

- Docker runs `pg` and `svix` on the host network. `openssl` is on this machine, on the CI runner, and on macOS.
- This session has no link to the human's Mac.

## Backlog

- 0000040 S-001, 0000042 S-002 and S-008, and 0000054 S-008 serve this row.
- Every other entry serves a later row, or needs a pack change.
