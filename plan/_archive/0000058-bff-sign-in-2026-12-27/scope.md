---
title: "Scope - BFF sign-in and host check"
summary: "In, out, and deferred boundaries for the BFF sign-in."
status: "active"
version: "0.16.0"
---
# Scope - BFF sign-in and host check

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Version:** 0.16.0

## In Scope

- The sign-in token, its failure limit, the host allowlist, and the preflight in `partner-bff` (ADR-0046).
- The sign-in form, sign-out, and messages in `partner-site`.
- The token in every system suite and guide step that reads a BFF.

## Out of Scope

- Named users, passwords, roles, and a password reset. The story map names this as a gap.
- A sign-in for the site's own files. They hold no partner data.
- A token change without a restart.

## Deferred

- Single sign-on. Blocked until a partner names its identity provider. Until then, one token serves everyone at a partner.
