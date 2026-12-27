---
title: "Migration proposal: staged token hash"
summary: "Keep the next token hash beside the old one while a reissue runs."
status: "applied"
version: "0.20.0"
---
# Migration proposal: staged token hash

**Component:** partner-portal
**Destructive:** no

## Change

- Add the optional key `stagedTokenSha256` to the metadata of a partner application in Svix. `partner-portal` owns it.
- The key holds one or two SHA-256 hashes in hex, with a space between them.
- No existing key changes.

## Why it is additive

- No key disappears, and no key changes type or name.
- An application with no such key works as before.
- An older portal ignores the key and accepts `tokenSha256` only.

## Decision record

ADR-0051 records the agent's decision to apply this change.
