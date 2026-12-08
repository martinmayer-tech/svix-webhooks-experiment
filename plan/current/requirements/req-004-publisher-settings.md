---
title: "Requirement: REQ-004 - Publisher settings"
summary: "EVENTS_PUBLISHER picks none or eventbridge, and core-api runs with no AWS setting by default."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-004 - Publisher settings

**Skill:** [plan](../../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000020-eventbridge-api-events
**Source:** US-004
**Priority:** must-have

## User Story

As a developer, I run `core-api` with no AWS access, so that local work and CI need no cloud account.

## Functional Requirements

- `EVENTS_PUBLISHER` takes `none` or `eventbridge`. Unset means `none`.
- With `none`, `core-api` builds no AWS client and reads no AWS setting. Writes still enqueue events, and a no-op sink discards them.
- With `eventbridge`, `EVENT_BUS_NAME` and `AWS_REGION` are both required. `EVENTBRIDGE_ENDPOINT` is optional and sets the SDK `endpoint`.
- The SDK reads credentials from its default chain. The repo holds no credential.
- A bad value stops the start with exit code 1 and one line that names the variable. Bad values are an unknown `EVENTS_PUBLISHER`, a missing `EVENT_BUS_NAME` or `AWS_REGION`, and an `EVENTBRIDGE_ENDPOINT` that isn't an `http` or `https` URL.
- The start log names the publisher and, for `eventbridge`, the bus name and region.

## Acceptance Criteria

- [ ] AC-1: Default is none
  - Given an environment with no `EVENTS_PUBLISHER` and no AWS variable
  - When `loadPublisherSettings` runs
  - Then it returns `none`, and building the app creates no EventBridge client
- [ ] AC-2: Missing setting
  - Given `EVENTS_PUBLISHER=eventbridge` and no `EVENT_BUS_NAME`
  - When `loadPublisherSettings` runs
  - Then it throws an error whose message names `EVENT_BUS_NAME`
- [ ] AC-3: Unknown publisher
  - Given `EVENTS_PUBLISHER=kafka`
  - When `loadPublisherSettings` runs
  - Then it throws an error whose message names `EVENTS_PUBLISHER` and its two allowed values

## Dependencies

- REQ-003 uses the settings to build the client.
