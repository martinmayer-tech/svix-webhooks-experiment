---
title: "Requirement: REQ-404 - Endpoint registration"
summary: "A partner registers, lists, reads, changes the auth of, and deletes endpoints with None, Bearer, API key, or Basic auth."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-404 - Endpoint registration

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-003, US-004
**Priority:** must-have

## User Story

As a partner, I register an endpoint with None, Bearer, API key, or Basic auth, so that my receiver can check each call. I also list, read, change the auth of, and delete my endpoints, so that I keep them current.

## Functional Requirements

- `POST /v1/endpoints` takes `url`, an optional `description`, optional `eventTypes`, and `auth`.
- `auth.type` takes `none`, `bearer`, `apiKey`, or `basic`, with the fields and headers in `design.md`.
- The portal creates the Svix endpoint, then sets its headers with `PUT .../headers/`. If the header write fails, it deletes the endpoint and returns 502.
- Endpoint metadata holds `authType`, `headerName`, and `username`. It never holds a secret.
- `url` must be absolute and at most 2048 characters. `http` needs `PORTAL_ALLOW_HTTP`.
- `eventTypes` must be unique and each one of the 11 `api-events` types.
- A reserved `headerName` gets 400. The reserved list is in `design.md`.
- Every reply shows the endpoint view: `id`, `url`, `description`, `eventTypes`, `auth`, and `createdAt`. No reply holds a token, key, or password.
- `GET /v1/endpoints` lists the partner's endpoints page by page. `GET /v1/endpoints/{endpointId}` reads one.
- `PUT /v1/endpoints/{endpointId}/auth` replaces the headers and the metadata. A switch to `none` clears the headers.
- `GET /v1/endpoints/{endpointId}/secret` returns `{ "key": "whsec_..." }`.
- `DELETE /v1/endpoints/{endpointId}` returns 204.
- `GET /v1/event-types` returns the 11 type names.
- A Svix fault gets 502 with code `UPSTREAM_ERROR` and a fixed message.

## Acceptance Criteria

- [ ] AC-1: Each auth option maps to its header
  - Given a Svix API fake
  - When a partner registers one endpoint with each of the four auth options
  - Then the fake gets no header, `Authorization: Bearer t1`, `X-Partner-Key: k1`, and `Authorization: Basic dTE6cDE=`
  - And each reply shows the type, header name, or username, and no secret
- [ ] AC-2: Bad input names the field
  - Given a partner token
  - When the partner sends a bad URL, event type, header name, or username
  - Then each reply is 400, and `details` names the field
  - And the cases are an `ftp` URL, a blocked `http` URL, type `foo.bar`, header `Svix-Id`, and a username with a colon
- [ ] AC-3: Care and the empty list
  - Given a partner with no endpoint
  - When the partner lists endpoints
  - Then the reply is 200 with `{ "data": [] }`
  - And after a create, the partner reads it, switches its auth to `none`, reads its secret, and deletes it

## Dependencies

- REQ-403 for the partner check. `api-events` for `EVENT_TYPES`.
