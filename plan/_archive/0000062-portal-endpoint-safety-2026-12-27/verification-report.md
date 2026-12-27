---
title: "Verification Report - 0000062-portal-endpoint-safety"
summary: "The host lookup proved against a local DNS server, and the reissue and the disabled mark against a real Svix server."
---
# Verification Report - 0000062-portal-endpoint-safety

## What ran

- Unit tests ran the lookup against a DNS server on loopback, with silent and failing answers.
- System tests ran the reissue and the disabled mark against Svix v1.105.0, the second one in Chromium.
- A fresh reviewer ran 4,096 fault orders of the reissue.
- A probe of real Svix found its metadata limit of 4,096 bytes. 20 hashes fit.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2101 AC-1 private name | unit | verified | 12 address sets got 400, and Svix got no call |
| REQ-2101 AC-2 doubt | unit | verified | The refusal came within 3.5 s from silent servers |
| REQ-2101 AC-3 two switches | unit | verified | `http://127.0.0.1/` got 400 with `PORTAL_ALLOW_HTTP` alone |
| REQ-2102 AC-1 text | unit | verified | Five kinds of broken text got 400 in both fields |
| REQ-2102 AC-2 header names | unit | verified | Seven names got 400 |
| REQ-2103 AC-1 first write | unit | verified | The old token worked after each fault |
| REQ-2103 AC-2 second write | unit | verified | The next token worked, also after ten more faults |
| REQ-2103 AC-3 no fault | unit, system | verified | The old token got 401 on real Svix |
| REQ-2104 AC-1 view | unit | verified | `disabled` was right on create, read, list, and auth change |
| REQ-2104 AC-2 page | system | verified | Chromium showed the mark for the disabled endpoint only |
| REQ-2105 AC-1 cap | unit | verified | The create after 500 open undos made no delete call |
| REQ-2106 AC-1 secrets | unit | verified | Each secret reply carried `no-store` |
| REQ-2106 AC-2 policy | unit, system | verified | The forms worked in Chromium |
| REQ-2107 AC-1 template | unit | verified | No line held the marker from the path, query, or `Host` |
| REQ-2107 AC-2 router error | unit | verified | A made-up error left one line with its code |

## Not verifiable

- A lookup against public DNS. This session has none.
- The changed Mac guide steps. This session has no link to the Mac.
