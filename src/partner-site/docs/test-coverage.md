# partner-site: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| Scaffold | 1 | none |
| REQ-601 site settings and headers | 38 | none |
| REQ-602 summary and list | none | `tests/system/req-602-summary-and-list.spec.ts` |
| REQ-603 filter, paging, and detail | none | `tests/system/req-603-filter-paging-detail.spec.ts` |
| REQ-604 empty and error states | none | `tests/system/req-604-empty-and-error-states.spec.ts` |
| REQ-605 system site flow | none | `tests/system/req-605-system-site-flow.spec.ts` |
| REQ-606 Mac site check | 13 | none |

The total is 52 unit tests in 3 files. The unit files are these:

- `tests/unit/test-u1-scaffold.test.ts` checks the workspace dependencies and the contract routes.
- `tests/unit/test-req-601-site-settings-and-headers.test.ts` checks the settings, the routes, the page policy, the config, and the static page.
- `tests/unit/test-req-606-mac-site-check.test.ts` reads the site section of `docs/mac-run-guide.md`.

The system specs start a real receiver, a real BFF, and the site, then drive the page in Chromium. They feed events with signed deliveries straight to the receiver, so they need no Svix server. The acceptance evidence for feature 0000041 holds the system test counts. The component has no integration tests.

## Commands

- Unit tests: `npm test` at the repo root, or see [Run the unit tests](README.md#run-the-unit-tests).
- System tests: see [Run the system tests](README.md#run-the-system-tests).

## Criteria that other components cover

- The Mac check in `docs/mac-run-guide.md` opens the page in Safari and in Chrome against the Compose Svix server. CI can't cover it.
