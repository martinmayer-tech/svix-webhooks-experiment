---
title: "Verification Report - 0000025-end-to-end-proof"
summary: "Each acceptance criterion checked by running the full stack in Chromium and by reading what the pages rendered."
---
# Verification Report - 0000025-end-to-end-proof

## What ran

- The local Svix server and Postgres ran in Docker on the host network.
- From `src/end-to-end`, the agent ran `npx playwright test --trace on` with the list reporter. Both specs started their own stacks. The stacks held `core-api`, the dispatcher, the portal, 4 receivers, 4 BFFs, the site, and fake AWS.
- The agent opened the trace frames and snapshots of the portal and site tests and read what Chromium rendered.
- The agent ran `npm run test:system` with `SVIX_SERVER_URL` unset, and the Vitest guide check.
- In a scratch clone, the agent deleted one row of the coverage table and ran the guide check again.
- After the run, no service process remained, and the Svix server held 0 applications.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1, REQ-901 AC-1 four endpoints from the portal page | Web UI | verified | The portal frame lists 4 endpoints on ports 3810 to 3813: No auth, Bearer token, API key in `X-Partner-Key`, and Basic as `acme` |
| Brief AC-1, REQ-901 AC-2 every type at every receiver | HTTP API | verified | Each of the 4 BFFs listed 12 events with all 11 types. Each event id matched the id that fake AWS recorded from `core-api` |
| Brief AC-2, REQ-901 AC-3 the site shows the chain | Web UI | verified | The site frame shows `Total: 12`, a count per type for all 11 types, and 12 rows. The order detail snapshot shows the customer id, the line, and a total of 2600 GBP |
| Brief AC-3, REQ-902 AC-1 rejected write | HTTP API | verified | A write that `core-api` rejected with 400 put no entry on fake AWS. Each BFF then listed the warm-up and the sentinel only |
| Brief AC-3, REQ-902 AC-2 deleted endpoint | Web UI | verified | The partner deleted the API key endpoint in the portal page, and the portal API then listed 3 endpoints. The other 3 BFFs got the sentinel. The API key BFF never listed it over 5 s |
| Brief AC-3, REQ-902 AC-3 stopped receiver | HTTP API | verified | With the Basic receiver stopped, the None and Bearer BFFs got the sentinel within 5 s. The Basic BFF answered 502 |
| Brief AC-4, REQ-903 AC-1 flow time | HTTP API | verified | Flow time p95 was 65 ms over 80 samples. The BFF p95 values ran from 63 to 66 ms, against a 5 s target |
| Brief AC-4, REQ-903 AC-2 no secret | Side effects | verified | The scan of every page, BFF reply, and service log found none of the run's secrets |
| REQ-903 AC-3 no silent pass, and run time | CLI | verified | With `SVIX_SERVER_URL` unset, the run exited 1 with an error that names the variable. Both specs ran in 17.3 s, against a 3 minute target |
| Brief AC-5, REQ-904 AC-1 and AC-2 coverage table | CLI | verified | The guide check passed 10 of 10. The table holds 6 rows, one per north-star item, and links each of the 6 Mac checks |
| REQ-904 AC-3 a missing check fails | CLI | verified | With the observability row deleted in a scratch clone, 3 guide tests failed and named the missing item and check |

## Not verifiable

None. The CI run time shows in the P4 CI log.
