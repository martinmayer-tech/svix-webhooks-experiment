---
title: "Requirement: REQ-1802 - HTTPS service"
summary: "A service with a certificate serves the same routes over TLS, and renews it with no restart."
status: "active"
version: "0.17.0"
---
# Requirement: REQ-1802 - HTTPS service

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Source:** US-002
**Priority:** must-have

## User Story

As an operator, I give a service a certificate and renew it with no restart, so that the receiver keeps its events.

## Functional Requirements

- With a certificate, the service speaks TLS 1.2 or later and nothing else on its port.
- Each route, header, and error reply stays as the contract says. A request with no `Host` still gets 400.
- A client has 10 s to finish a handshake.
- `SIGHUP` reads both files again. New connections get the new pair. A bad pair logs an error and changes nothing.
- The start and each reload log the end date of the certificate.

## Acceptance Criteria

- [ ] AC-1: Same service over TLS
  - Given a service with a certificate
  - When a client calls a route over TLS 1.2 or 1.3
  - Then it gets the contract reply
  - And TLS 1.1 and plain HTTP get no route reply
- [ ] AC-2: Reload
  - Given a running service
  - When its files change and it gets `SIGHUP`
  - Then the next connection sees the new certificate, and an open one still works
  - And a bad pair leaves the old certificate in use
- [ ] AC-3: Stop
  - Given a client that opened a TCP socket and sent nothing
  - When the service stops
  - Then the socket closes within 2 s
