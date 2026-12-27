---
title: "Requirement: REQ-1703 - Site sign-in"
summary: "The site shows partner data only between a sign-in and a sign-out."
status: "active"
version: "0.16.0"
---
# Requirement: REQ-1703 - Site sign-in

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Source:** US-003
**Priority:** must-have

## User Story

As a partner user, I sign in and out on the site, so that I control who sees my webhooks on this screen.

## Functional Requirements

- Before sign-in the page shows a form with a **Sign-in token** field and a **Sign in** button, and no webhook part.
- The page holds the token in memory only, and clears the field after each try.
- A 401 brings the form back with `The sign-in token is not right.`
- A 429 shows `Too many tries. Wait {n} seconds, then refresh.`

## Acceptance Criteria

- [ ] AC-1: Sign in and out
  - Given a running BFF with events
  - When the user signs in, then selects **Sign out**
  - Then the page shows the summary and rows, and then the form alone
  - And a reply that arrives after sign-out shows nothing
- [ ] AC-2: Wrong token
  - Given the sign-in form
  - When the user signs in with a wrong token
  - Then the page shows the form and the message, and no webhook part
  - And the right token then works
- [ ] AC-3: No trace of the token
  - Given a signed-in page
  - When the test reads the page, its address, its storage, its cookies, and the site replies
  - Then none holds the token
