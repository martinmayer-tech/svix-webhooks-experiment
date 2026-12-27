---
title: "Requirement: REQ-1801 - Start check"
summary: "A service refuses to serve clear text beyond loopback."
status: "active"
version: "0.17.0"
---
# Requirement: REQ-1801 - Start check

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000059-tls
**Source:** US-001
**Priority:** must-have

## User Story

As an operator, I can't expose a service in clear text by mistake, so that no token or event leaks.

## Functional Requirements

- `TLS_CERT_FILE` and `TLS_KEY_FILE` name PEM files. A service needs both or neither.
- With neither, `HOST` must be `localhost`, an address in `127.0.0.0/8`, or `::1`.
- The pair must match, need no passphrase, and be valid at the time of the start.
- Each error names the setting. It never holds the path, the `HOST` value, or any file content.

## Acceptance Criteria

- [x] AC-1: Clear text beyond loopback
  - Given a service with no certificate
  - When `HOST` is `0.0.0.0`, `::`, a network address, or a host name other than `localhost`
  - Then the start stops with a line that names `TLS_CERT_FILE` and `TLS_KEY_FILE`
  - And each loopback form still starts
- [x] AC-2: Bad pair
  - Given one file alone, a missing file, a file with no certificate, a key of another certificate, or an expired one
  - When the service starts
  - Then it stops with a line that names the setting and holds no path or content
