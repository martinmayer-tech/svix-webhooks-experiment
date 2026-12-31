# service-images: quirks

## The bundle sits in `bin/`

A service finds `openapi.yaml`, `public/`, and `schemas/` one level above its own file. The bundle goes to `bin/`, so the same code works from source and from the image.

## Amazon ECS ignores the image health check

Docker reads `HEALTHCHECK` from the image. Amazon ECS reads the health check from the task definition only, so set the same command there.

## The bundle defines `require`

Some packages are CommonJS and call `require` for a Node module. An ES module has no `require`, so the build adds one at the top of each bundle.

## Run one container of `core-api` and one of `partner-portal`

`core-api` keeps its data and its rate counts in memory, and one process owns the outbox file (ADR-0048). `partner-portal` keeps its locks and counts in memory. Stop the old container before you start the new one.

## The key file must be readable by user 65532

`openssl` writes a key with mode 0600. A mounted key that belongs to another user stops the start with a log line that names `TLS_KEY_FILE`.

## The base image needs renewals

The digest pins the base image. Debian and Node security fixes arrive only when someone changes the digest in `Dockerfile`.

## The system tests use the host network

The containers reach Svix and the stand-ins on loopback. Docker Desktop on a Mac does not share that network, so the tests skip on macOS.

## The certificate maker builds the certificate by hand

`node:crypto` makes keys and signatures but no certificate. `src/make-certificate.ts` writes the few DER bytes itself, so no image holds a certificate library (ADR-0062).

## A container leaves a volume behind

The image declares `/run/task` as a volume, so Docker makes one for each container. Remove a container with `docker rm --volumes`, or its volume stays.
