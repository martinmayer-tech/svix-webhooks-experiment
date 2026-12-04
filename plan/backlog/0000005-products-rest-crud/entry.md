---
title: "Backlog Entry: 0000005 - Products REST CRUD from an OpenAPI contract"
summary: "Products REST CRUD from an OpenAPI contract"
status: "open"
priority: "medium"
theme: "initiative"
---
# Backlog Entry: 0000005 - Products REST CRUD from an OpenAPI contract

**Source feature:** 0000004-products-rest-crud
**Source phase:** I-B Activate
**Deferral source:** human request
**Date filed:** 2026-12-04

---

## Problem

No service exposes product data. The prototype needs a contract-first REST API with create, read, update, delete, and list operations.

## Suggested Action

Add the `resource-api` component. Write an OpenAPI 3.1 contract for `/products`. Serve it from Fastify with request and response validation against the contract. Store products in PostgreSQL through a migration that `resource-api` owns.

## Observable condition

A product created with `POST /products` returns 201, reads back with `GET /products/{id}`, updates with `PATCH`, and returns 404 after `DELETE`.

## Why Deferred

The human charted this work as one step of initiative 0000001. It runs in step order.
