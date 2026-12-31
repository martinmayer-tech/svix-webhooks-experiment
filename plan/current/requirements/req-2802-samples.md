---
title: "Requirement: REQ-2802 - Sample receivers"
summary: "Four receivers accept a real delivery and refuse every bad one."
status: "active"
version: "0.27.0"
---
# Requirement: REQ-2802 - Sample receivers

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000068-partner-kit
**Source:** US-002
**Priority:** must-have

## User Story

As a partner developer, I run a receiver in my own language, so that I start from a correct signature check.

## Functional Requirements

- The kit holds a receiver in Node, Python, PHP, and Java, with no package to install.
- Each one reads the secret from an environment variable, and names a missing or broken one.
- Each one prints one line for each delivery, and never the secret.

## Acceptance Criteria

- [ ] AC-1: Good deliveries
  - Given each sample
  - When a delivery has a right signature, or two signatures of which one is right
  - Then the sample answers 204
- [ ] AC-2: Bad deliveries
  - Given each sample
  - When a delivery has another body, no signature, a signature by another secret, or a time over 5 minutes off
  - Then the sample answers 401
- [ ] AC-3: Repeats
  - Given each sample
  - When the same delivery arrives twice
  - Then the sample answers 204 twice and handles it once
- [ ] AC-4: Known signature
  - Given the made-up secret, body, and signature on the page
  - When the Svix library signs the same content
  - Then both signatures are equal
