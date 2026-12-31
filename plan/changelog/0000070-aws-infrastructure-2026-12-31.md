# Changelog (0000070-aws-infrastructure, 31 DEC 2026)

**Feature:** AWS infrastructure as code
**Version:** 0.25.0
**PR:** [#30](https://github.com/martinmayer-tech/svix-webhooks-experiment/pull/30). The north-star skill sets the link in its post-merge commit

## What changed

- Three CloudFormation templates in `src/aws-hosting/templates/` describe the image registry, the whole system, and one partner (ADR-0061).
- `docs/aws-guide.md` leads from an empty AWS account to a delivered webhook, and back.
- Each image can write a certificate for its own task when it starts (ADR-0062).
- `EVENT_OUTBOX_GUARD_FOLDER` moves the outbox guard of `core-api` to a local folder, so the file can sit on a shared disk (ADR-0062).
- On AWS, Svix keeps its queue in Valkey, so a restart loses no waiting retry (ADR-0063).
- `npm run -s make-secrets` prints the secret values that a deploy needs.
- `IMAGE_PLATFORM` builds the images for another processor.
- CI lints the templates with `cfn-lint`.

## Why

The north star asks for one partner on a hosted AWS service. The human has the AWS account, so the templates prove themselves on local stand-ins first.

## Upgrade

- This version changes no stored data. With `EVENT_OUTBOX_GUARD_FOLDER` unset, `core-api` works as before.
- Each image declares the volume `/run/task`. Remove a container with `docker rm --volumes`, or its volume stays.

## Limits

- No one has deployed the templates to AWS yet.
- A deploy stops each service for a short time, and `core-api` forgets its records (ADR-0004).
- The tasks have public addresses, which the security groups close.
- The local run does not test roles, security groups, DNS, or Amazon EFS.

## Deviations

- The plan put a config copy for the collector in the templates with no change. The copy also drops health checks, because AWS bills each trace.
- The plan left `src/end-to-end/` alone. Its helper now removes the volume of each container too.

## Validation results

- Clean clone of `HEAD`: lint, template lint, type check, 1,644 unit tests, and 143 system tests pass.
- Security: two medium and five low findings. The agent fixed four, and three low ones stay open.

## Skipped phases

None
