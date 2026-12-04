---
title: "Backlog Entry: 0000011 - Consumer client that calls the REST API"
summary: "Consumer client that calls the REST API"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000011 - Consumer client that calls the REST API

**Source feature:** 0000010-consumer-rest-client
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

Nothing proves that a separate service can consume the API from its contract.

## Suggested Action

Add a `consumer-app` component with a typed client generated from the OpenAPI contract. It calls every CRUD operation and handles errors, timeouts, and retries on 5xx responses.

## Observable condition

A `consumer-app` test runs create, read, update, list, and delete against `resource-api` and each call returns the status code the contract defines.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
