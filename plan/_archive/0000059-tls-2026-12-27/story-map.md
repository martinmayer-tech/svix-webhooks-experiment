---
title: "Story Map - 0000059-tls"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000059-tls

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Set up a service | Set `HOST` beyond loopback with no certificate, and see the start stop | US-001 | REQ-1801 |
| Set up a service | Set the two files, and see a bad pair stop the start | US-002 | REQ-1801 |
| Set up a service | Get a certificate | none | gap: out of scope |
| Run a service | Call it over HTTPS | US-002 | REQ-1802 |
| Run a service | Renew the certificate with no restart | US-002 | REQ-1802 |
| Run a service | Stop it while a client holds a silent socket | US-002 | REQ-1802 |
| Join two services | Set the URL of a remote service, and see `http` stop the start | US-003 | REQ-1803 |
| Read webhooks | See a delivery on the page with TLS on each hop | US-004 | REQ-1804 |

## Gaps

- Get a certificate: each operator has an authority already, or makes a private one. `scope.md` lists it.
