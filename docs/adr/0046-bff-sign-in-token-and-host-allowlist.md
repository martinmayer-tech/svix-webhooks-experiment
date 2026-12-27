---
title: "ADR 0046: one sign-in token per BFF, held in page memory, and a host allowlist"
summary: "Each BFF needs a bearer token that a partner user pastes into the site. The page holds it in memory only. The BFF also refuses a Host header outside its allowlist."
status: "accepted"
component: "partner-bff"
version: "0.16.0"
---
# ADR-0046 - One sign-in token per BFF, held in page memory, and a host allowlist

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000058-bff-sign-in
**Component:** partner-bff
**Decided by:** agent
**File:** `docs/adr/0046-bff-sign-in-token-and-host-allowlist.md`
**Date:** 2026-12-27T21:31:45Z

## Context

ADR-0023 left the BFF with no sign-in and made loopback its only guard. A probe with no credential read a partner's counts, and so did one with `Host: evil.example`. The second one matters in a browser. A hostile page can point its own name at `127.0.0.1` and then read the reply as its own (backlog 0000042 S-001). The north star now asks for a system that is ready for a first real partner.

## Decision

- Each `/v1` route needs `Authorization: Bearer {BFF_SIGN_IN_TOKEN}`. The BFF does not start without the setting.
- One token serves one BFF, and so one partner (ADR-0020). It must differ from `RECEIVER_READ_TOKEN`, so a browser never holds a token that opens the receiver.
- The BFF compares SHA-256 digests in constant time. It judges at most 20 wrong tokens per address per minute (ADR-0045). A request with no token gets 401 and does not count. The other three services follow the same rule.
- The site page asks for the token and keeps it in memory. It uses no cookie and no browser storage. A reload asks again.
- The BFF serves `localhost`, `127.0.0.1`, `[::1]`, a specific `HOST`, and the names in `BFF_ALLOWED_HOSTS`. Any other name gets 421 `MISDIRECTED_REQUEST`.
- `/health` skips both checks, because a health check often calls by address. It returns no partner data.
- The BFF answers a CORS preflight for a `/v1` path from its one allowed origin.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A session cookie after a token check | A reload keeps the session. Page script can't read the cookie | The site and the BFF have separate origins, so the cookie needs CORS credentials, a forgery guard, and TLS. The BFF needs a session store | More parts to get wrong, for one saved paste |
| Single sign-on, such as Amazon Cognito | Named users, and each person's access can end alone | Needs an AWS account link and a partner's identity provider. The cloud session can test neither | Deferred until a partner names its provider |
| Reuse the portal's partner token | One token for each partner | Each check would cost a Svix read. A leak from the site would also open endpoint settings | One leak should open one thing |
| The `Host` check alone | No change for users | Any process or person that reaches the port still reads the events | The row asks for a sign-in |

## Affected Components

| Component | Impact |
|-----------|--------|
| partner-bff | Token check, failure limit, host allowlist, and preflight |
| partner-site | Sign-in form, sign-out, and two messages |
| core-api, partner-portal, partner-receiver | A request with no credential no longer counts as a failure |

## Consequences

**Positive:**
- A caller needs a 32-character secret to read a partner's events.
- No other site can use a signed-in browser, because the browser sends the token by itself nowhere.

**Negative:**
- A reload asks for the token again.
- People at one partner share a token. To remove one person, the operator changes it for all.
- A BFF that ran before this change needs a new setting to start.

**Risks:**
- The token crosses plain HTTP until row 18 adds TLS. Keep the BFF on loopback until then.
- A page on any site can still use up the 600 requests of a user's address. It reads nothing.

## Related ADRs

- ADR-0020 - depends-on
- ADR-0023 - amends
- ADR-0024 - amends
- ADR-0045 - extends

## Status key

| Status | Meaning |
|--------|---------|
| proposed | The decision awaits acceptance |
| accepted | The decision stands |
| superseded | A later ADR replaces it |
