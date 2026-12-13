---
title: "ADR 0017: partner tokens hashed in Svix application metadata"
summary: "An operator token onboards partners. Each partner gets a one-time token whose SHA-256 hash lives in its Svix application metadata. The portal owns partner applications."
status: "accepted"
component: "partner-portal"
version: "0.5.0"
---
# ADR-0017 - Partner tokens hashed in Svix application metadata

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000022-partner-portal
**Component:** partner-portal
**Decided by:** agent
**File:** `docs/adr/0017-partner-tokens-in-svix-metadata.md`
**Date:** 2026-12-12T09:34:49Z

## Context

The north star asks for a portal where partners register endpoints. Partners need an identity, and a partner must never reach another partner's endpoints. The north star allows no database besides the one Svix needs. ADR-0014 gives each partner one Svix application.

## Decision

- An operator token guards the partner routes for operators. It comes from `PORTAL_OPERATOR_TOKEN` and holds 32 or more characters.
- Each partner gets a token `pp.{applicationId}.{secret}`, with 32 random bytes of secret in base64url.
- Svix application metadata `tokenSha256` holds the SHA-256 hex of the full token. Metadata `kind` `partner` marks portal applications.
- The portal reads the application by the id in the token, hashes the token, and compares digests with `timingSafeEqual`.
- The portal shows a token once, at create or reissue. A reissue overwrites the hash.
- `partner-portal` owns partner applications, their endpoints, and their endpoint headers in Svix. `webhook-dispatcher` only lists application ids.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A portal database of partners | Familiar shape | Breaks the north-star limit on databases | The limit rules it out |
| Static partner tokens in the environment | No write path | Onboarding needs a restart and a config edit | The portal must onboard partners at run time |
| Svix app portal access tokens | Built into Svix Cloud | The self-hosted server has no hosted portal | It does not exist in the open source server |
| Plain token in metadata | Fewer steps | Anyone with the Svix token reads every partner token | A hash keeps the token useless if metadata leaks |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-portal | Issues and checks tokens, and owns partner applications |
| webhook-dispatcher | None. It keeps sending to every application |

## Consequences

**Positive:**
- No new data store. Svix holds every partner record.
- A leaked Svix metadata dump holds no usable partner token.

**Negative:**
- Each partner call costs one extra Svix read to fetch the hash.
- A token has no expiry. The operator reissues it to revoke the old one.

**Risks:**
- A Svix token holder can overwrite a hash. The Svix token stays an operator secret.

## Related ADRs

- ADR-0014 - extends
