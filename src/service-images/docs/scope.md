# service-images: scope

## In scope

- The bundle build, the `Dockerfile`, the image build, the health check, and the certificate maker.
- Unit tests of the bundles, and system tests of the images.
- The test of the trusted proxy setting through a balancer (REQ-2503).

## Out of scope

- An image registry and any AWS resource.
- Images for the Svix server, PostgreSQL, and the ADOT collector.
- An arm64 test. The base image has an arm64 build, and CI runs on amd64.

## Deferred

Nothing.
