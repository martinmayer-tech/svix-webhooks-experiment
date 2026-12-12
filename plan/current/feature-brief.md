---
title: "Feature Brief - Partner portal for endpoint registration"
summary: "A partner portal registers webhook endpoints in Svix with None, Bearer, API key, or Basic auth."
status: "approved"
version: "0.5.0"
---
# Feature Brief - Partner portal for endpoint registration

**Feature ID:** 0000022-partner-portal

> The agent drafted this brief from roadmap row 5 and `plan/north-star.md`.

## Business Goal

The north star asks for a portal where partners register endpoints, with an auth option for each endpoint. The dispatcher already sends each `core-api` event to every Svix application. This feature gives each partner a Svix application and a way to add endpoints to it. Each endpoint then receives webhooks with the auth header the partner chose.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Partner onboarding | As an operator, I create a partner and hand over a one-time token, so that the partner can manage their own endpoints | must-have | 1 |
| Partner sign-in | As a partner, I call the portal with my token, so that I see only my own endpoints | must-have | 1 |
| Endpoint registration | As a partner, I register an endpoint with None, Bearer, API key, or Basic auth, so that my receiver can check each call | must-have | 1 |
| Endpoint care | As a partner, I list, read, change the auth of, and delete my endpoints, so that I keep them current | must-have | 1 |
| Portal page | As a partner, I use a web page for these tasks, so that I need no API client | must-have | 1 |

## Waves

| Wave | Features Included | Ships When |
|------|-------------------|------------|
| 1 | All five | Every acceptance criterion passes in CI |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| `partner-portal` | microservice with a web page | new | Onboards partners and manages their endpoints through the Svix API |
| `api-events` | library | existing | Supplies the 11 event type names for the filter |
| `webhook-dispatcher` | microservice | existing | No change. It sends each event to every partner application |
| Svix server | external service | existing | Stores applications, endpoints, headers, and signing secrets |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| Partner applications, endpoints, and endpoint headers in Svix | `partner-portal` | `webhook-dispatcher` lists application ids only |

### Integration Points

| From | To | Method | Contract |
|------|-----|--------|----------|
| Browser | `partner-portal` | HTTP JSON | `src/partner-portal/docs/openapi.yaml` |
| `partner-portal` | Svix server | `svix` SDK over HTTP | Svix API v1 |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 6 |
| Runtime | Node 22 |
| Framework | Fastify 5 |
| Frontend | One static HTML page with a separate script, no framework |
| Database | PostgreSQL 16, for Svix only |
| ORM | none |
| Testing | Vitest for unit tests, Playwright Test 1.63.0 for system API and browser tests |
| IaC | none |
| Cloud | none for this row |
| Compute | local Node process |
| CI | GitHub Actions, with PostgreSQL and Svix server |
| Build target | local |

## Scope Boundaries

### In Scope
- A new `src/partner-portal` service with an OpenAPI contract.
- Operator routes to create and list partners and to reissue a partner token.
- Partner routes to create, list, read, delete, and change the auth of endpoints, and to read the signing secret.
- The four auth options as Svix endpoint headers.
- An optional event type filter from the 11 types.
- One web page with a strict content security policy.
- System tests against a real Svix server, including delivery to a local receiver.
- Mac run guide steps for the portal.

### Out of Scope
- The partner receiver, BFF, and site. Roadmap row 6.
- Tracing. Roadmap row 7.
- Partner self sign-up, passwords, and single sign-on.
- Rate limiting. Backlog 0000029 tracks it for `core-api`.

### Deferred
- Nothing deferred.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Registration latency | p95 under 500 ms per endpoint registration | 20 registrations in a system test against the local Svix server |
| Security | No auth secret or token in a response body after creation, or in a log | Unit tests and a system test |

## Constraints and Assumptions

### Constraints
- No database besides the one Svix needs. Svix application metadata holds the token hash.
- Svix server v1.105.0 ignores `headers` on endpoint create. The portal sets them through `PUT .../headers/`.
- Svix blocks delivery to private addresses unless `SVIX_WHITELIST_SUBNETS` allows them.

### Assumptions
- Svix masks `Authorization` and `X-Api-Key` values on read. The probe showed both under `sensitive`.
- Svix sends stored endpoint headers with each delivery. The probe showed a Basic header arrive.

## Scenario Paths

**Happy path:**

> An operator creates partner Acme and passes the token to Acme. Acme registers a Bearer endpoint. The next `core-api` event reaches it with the Bearer header and a Svix signature.

**First-run path:**

> No partner exists. The operator list is empty. The portal page asks for a partner token before it shows anything.

**Error / sad path:**

> A partner sends a wrong token and gets 401. A bad URL or auth body gets 400 with the field named. A Svix outage gets 502, and the reply holds no secret.

**Cross-session continuity:**

> Svix holds every partner and endpoint. A portal restart loses nothing. A lost token needs a reissue by the operator.

## Acceptance Criteria

- [ ] AC-1: `POST /v1/partners` with the operator token creates a Svix application and returns a partner token once. `GET /v1/partners` lists partners without tokens.
- [ ] AC-2: A request with a missing or wrong token gets 401. A partner token never reaches another partner's endpoints. A foreign endpoint id gets 404.
- [ ] AC-3: `POST /v1/endpoints` registers an endpoint with auth `none`, `bearer`, `apiKey`, or `basic`. Svix stores the matching header.
- [ ] AC-4: No response after creation holds an auth secret or a token. Responses name the auth type, the API key header name, and the Basic username only.
- [ ] AC-5: The partner lists, reads, deletes, and replaces the auth of an endpoint, and reads its signing secret.
- [ ] AC-6: A bad URL, auth body, reserved header name, or unknown event type gets 400. The reply names the field.
- [ ] AC-7: A system test delivers a `core-api` event through Svix to a local receiver for each auth option, with the right header.
- [ ] AC-8: A browser test signs in on the portal page, registers an endpoint, sees it listed, and deletes it.
- [ ] AC-9: A missing or bad setting stops the start with exit code 1 and names the variable. `GET /health` returns 200.
- [ ] AC-10: `docs/mac-run-guide.md` lists the portal checks for the Mac.
