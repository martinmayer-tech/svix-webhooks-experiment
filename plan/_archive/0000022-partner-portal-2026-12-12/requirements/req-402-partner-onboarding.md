---
title: "Requirement: REQ-402 - Partner onboarding"
summary: "An operator creates partners as Svix applications and gets a one-time token for each."
status: "active"
version: "0.5.0"
---
# Requirement: REQ-402 - Partner onboarding

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I create a partner and hand over a one-time token, so that the partner can manage their own endpoints.

## Functional Requirements

- `POST /v1/partners` takes `{ "name" }`, 1 to 100 characters, and needs the operator token.
- It creates a Svix application with that name and metadata `kind` `partner` and `tokenSha256`.
- It returns 201 with `id`, `name`, `createdAt`, and `token`. The `id` is the Svix application id.
- The token takes the form `pp.{id}.{secret}`, with 32 random bytes of secret in base64url.
- `tokenSha256` holds the SHA-256 hex of the full token. Svix never holds the token itself.
- `GET /v1/partners` lists every Svix application with `kind` `partner`, page by page. Each item holds `id`, `name`, and `createdAt` only.
- `POST /v1/partners/{partnerId}/token` writes a new hash and returns a new token. The old token then gets 401.
- An unknown `partnerId` gets 404. A partner token on an operator route gets 401.

## Acceptance Criteria

- [ ] AC-1: Create returns the token once
  - Given the operator token
  - When the operator creates partner `Acme`
  - Then the reply is 201 with a `pp.` token, and Svix metadata holds its SHA-256 hash and no token
- [ ] AC-2: List hides tokens, and an empty list is empty
  - Given no partner application in Svix
  - When the operator lists partners
  - Then the reply is 200 with `{ "data": [] }`
  - And after two creates, the list holds two items with no `token` or `tokenSha256`
- [ ] AC-3: Reissue
  - Given a partner and its first token
  - When the operator reissues the token
  - Then the new token works and the first token gets 401

## Dependencies

- REQ-401 for the settings. REQ-403 for the token check.
