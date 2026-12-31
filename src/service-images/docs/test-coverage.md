# service-images: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-2501 production build | 13 | none |
| REQ-2502 service images | none | 13 in `tests/system/req-2502-service-images.spec.ts` |
| REQ-2503 trusted proxy | 24 in the four services | 2 in `tests/system/req-2503-behind-a-balancer.spec.ts` |
| REQ-2601 hosted start | 3, and 4 in `core-api` | 1 in `tests/system/req-2601-hosted-start.spec.ts` |

The total is 16 unit tests in 2 files and 16 system tests in 3 files.

- The unit tests build into a folder outside the repo and start each bundle with plain Node.
- The REQ-2502 spec starts each image with a read-only file system and no Linux capability. The build runs with a strict umask, so the spec proves that user 65532 can read each file.
- The REQ-2503 spec puts a small TLS proxy in front of the `core-api` image. It adds the caller address as an AWS load balancer does.

## Criteria that other components cover

- `end-to-end` runs the whole system from the images (REQ-2504).
