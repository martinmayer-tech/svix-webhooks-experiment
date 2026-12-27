# Changelog (0000062-portal-endpoint-safety, 27 DEC 2026)

**Feature:** Portal endpoint safety
**Version:** 0.20.0
**PR:** [#24](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/24). The north-star skill sets the link in its post-merge commit

## What changed

- The portal looks each endpoint host up in DNS, and refuses one with a private address or no answer (ADR-0050).
- `PORTAL_ALLOW_PRIVATE_HOSTS` opens private hosts. `PORTAL_ALLOW_HTTP` opens `http` only.
- A token reissue takes two writes, so a Svix fault leaves a token that works (ADR-0051). The reply gains `oldTokenRevoked`.
- Each endpoint view gains `disabled`, and the page marks a disabled endpoint.
- Names and descriptions refuse control characters. Cookie and proxy header names get 400.
- The portal holds at most 500 open undos, and sends `no-store` with each `/v1/` reply.
- The request lines of three services hold the route template, and no path, query, or `Host`.

## Why

The first real partner picks the URLs that Svix calls, and holds a token that must keep working.

## Upgrade

- For a local run that registers a loopback receiver, set `PORTAL_ALLOW_PRIVATE_HOSTS=true` beside `PORTAL_ALLOW_HTTP=true`.
- In production, leave both unset. Give the portal a DNS server that knows public names.
- A client that checks reply fields strictly must accept `disabled` and `oldTokenRevoked`.

## Deviations

- The plan kept two staged hashes. The review showed that this could drop a token in use, so the portal keeps 20.
- Four older tests used special IPv6 addresses as public ones. They now expect a refusal.

## Validation results

- Clean clone of `HEAD`: lint, type check, 1,426 unit tests, and 97 system tests pass.
- Security: one medium, six low, and three informational findings. The agent fixed six and accepted four.

## Skipped phases

None
