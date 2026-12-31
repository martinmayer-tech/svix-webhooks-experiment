# service-images: test coverage

The repo has no line coverage tool. This file counts tests per requirement.

| Requirement | Unit tests (Vitest) | System tests (Playwright) |
|-------------|---------------------|---------------------------|
| REQ-2501 production build | 13 | none |
| REQ-2502 service images | none | 13 in `tests/system/req-2502-service-images.spec.ts` |
| REQ-2503 trusted proxy | 24 in the four services | 2 in `tests/system/req-2503-behind-a-balancer.spec.ts` |

The total is 13 unit tests in 1 file and 15 system tests in 2 files.

- The unit tests build into a folder outside the repo and start each bundle with plain Node.
- The REQ-2502 spec starts each image with a read-only file system and no Linux capability.
- The REQ-2503 spec puts a small TLS proxy in front of the `core-api` image. It adds the caller address as an AWS load balancer does.

## Criteria that other components cover

- `end-to-end` runs the whole system from the images (REQ-2504).
