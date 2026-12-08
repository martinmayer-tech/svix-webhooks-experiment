---
title: "Requirement: REQ-001 - Categories CRUD"
summary: "Create, read, update, list, and delete categories."
status: "active"
version: "0.2.0"
---
# Requirement: REQ-001 - Categories CRUD

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000019-core-api-catalogue-and-orders
**Source:** US-001
**Priority:** must-have

## User Story

As a partner developer, I create, read, update, list, and delete categories, so that I can group products.

## Functional Requirements

- `POST /api/v1/categories` takes `name`, `slug`, and an optional `description`. It returns 201 with the category, a UUID `id`, and `createdAt` and `updatedAt` times.
- `slug` matches `^[a-z0-9]+(-[a-z0-9]+)*$` and is at most 80 characters.
- `GET`, `PATCH`, and `DELETE` on `/api/v1/categories/{id}` return 200, 200, and 204. An unknown id returns 404 `NOT_FOUND`.
- `GET /api/v1/categories` pages with `limit` and `offset` like products.
- A second category with the same `slug` returns 409 `CONFLICT`, on create or update.

## Acceptance Criteria

- [ ] AC-1: Category lifecycle
  - Given a valid API key
  - When the client creates, reads, patches, and deletes a category
  - Then the calls return 201, 200, 200, and 204, and a later get returns 404
- [ ] AC-2: List
  - Given 3 stored categories
  - When the client lists with `limit=2`
  - Then the page holds 2 categories, `total` 3, and `next` 2
- [ ] AC-3: Duplicate slug
  - Given a category with slug `garden`
  - When the client creates another with slug `garden`
  - Then the response is 409 with code `CONFLICT`

## Dependencies

- REQ-006 for the conflict check. REQ-007 for auth and contract coverage.
