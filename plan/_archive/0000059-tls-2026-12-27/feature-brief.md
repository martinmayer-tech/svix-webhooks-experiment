---
title: "Feature Brief - TLS on every reachable service"
summary: "Each service can serve HTTPS from a certificate file. It refuses to listen beyond loopback without one, and refuses to send a secret in clear text."
status: "approved"
version: "0.17.0"
---
# Feature Brief - TLS on every reachable service

**Feature ID:** 0000059-tls

> The agent drafted this brief from roadmap row 18, `plan/north-star.md`, and backlog entries 0000040, 0000042, and 0000054.

## Business Goal

The north star asks for a system that is ready for a first real partner. Today every token and every event crosses the network in clear text once a service listens beyond loopback. TLS closes that gap, and a start check makes sure that nobody forgets it.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Start check | As an operator, I can't expose a service in clear text by mistake, so that no token or event leaks | must-have | 1 |
| HTTPS service | As an operator, I give a service a certificate and renew it with no restart, so that the receiver keeps its events | must-have | 1 |
| Outbound check | As an operator, I can't send a token to a remote host in clear text, so that no credential leaks | must-have | 1 |
| Proof over TLS | As a partner, I know that a delivery reaches my page over TLS from end to end, so that I can trust the set-up | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All four | CI passes and P3 accepts the build |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| The six services | service | existing | Read a certificate and key, serve HTTPS, and refuse a clear-text start beyond loopback |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| none | none | none |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| `partner-bff` | `partner-receiver` | REST over HTTPS | No route or reply changes |
| Svix server | `partner-receiver` | webhook over HTTPS | No route or reply changes |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Database | none |
| ORM | none |
| Testing | Vitest and Playwright |
| IaC | none |
| Cloud | none for this feature |
| Compute | local Node processes |
| CI | GitHub Actions |
| Build target | local |

## Scope Boundaries

### In Scope
- Two settings in each service, the start check, and a reload on `SIGHUP`.
- The stop rule for a socket that never starts TLS.
- The clear-text check on `RECEIVER_URL`, `SVIX_SERVER_URL`, and `SITE_BFF_URL`.
- A system test over TLS, and the Mac guide steps.

### Out of Scope
- Issuing or renewing certificates.
- Client certificates.
- HTTP/2.

### Deferred
- An `HSTS` header. Blocked until a partner has a public host name.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Protocol | TLS 1.2 or later | A unit test offers TLS 1.1 |
| Stop time | Every socket closes within 8 s, a silent one within 2 s | A unit test with a silent TCP socket |
| Renewal | No dropped request and no lost event on a reload | A unit test reloads a running server |

## Constraints and Assumptions

### Constraints
- No new dependency. Node serves TLS itself.
- Each service keeps its own copy of the rule (ADR-0032).

### Assumptions
- An operator has a certificate from a public or private authority. Impact if wrong: the service stays on loopback.
- A proxy that ends TLS can also speak TLS to the service. Impact if wrong: the proxy must run on the same host.

## Scenario Paths

**Happy path:** an operator sets `TLS_CERT_FILE` and `TLS_KEY_FILE`, and the service serves HTTPS on any address.

**First-run path:** an operator sets `HOST=0.0.0.0` alone. The start stops and names the two settings.

**Error / sad path:** the certificate has expired, or the key belongs to another one. The start stops and names the setting.

**Cross-session continuity:** the operator renews the files and sends `SIGHUP`. New connections get the renewed certificate, and the receiver keeps its events.

## Acceptance Criteria

- [x] AC-1: Each of the six services refuses to start on a non-loopback `HOST` with no certificate.
- [x] AC-2: With a certificate, each service serves its routes over TLS 1.2 or later, and no longer answers plain HTTP.
- [x] AC-3: A certificate that can't work stops the start, and the error holds no path or key.
- [x] AC-4: `SIGHUP` loads renewed files with no restart, and a bad file leaves the old certificate in use.
- [x] AC-5: No service accepts an `http` URL to a remote host for a call that carries a secret.
- [x] AC-6: A delivery reaches the partner page with TLS on the receiver, the BFF, and the site.

## Environment

- Docker runs Svix server v1.105.0 and PostgreSQL 16 on the host network.
- The session holds 3 AWS credential variables. The agent uses none of them.

## Backlog pickup

- 0000040 S-001, 0000042 S-002 and S-008, and 0000054 S-008: pulled in. The rest of each entry stays.
- Every other entry: leave.

## Release size

`releaseSize` is `medium`, so the budget is 8 points. The row comes to 8 points.
