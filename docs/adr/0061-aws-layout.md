---
title: "ADR 0061: three CloudFormation templates run the system on AWS Fargate"
summary: "One hub task holds Svix and its two clients. Each partner gets a stack of its own."
status: "accepted"
component: "aws-hosting"
version: "0.25.0"
---
# ADR-0061 - Three CloudFormation templates run the system on AWS Fargate

**Skill:** [plan](../../.claude/skills/ravintio-plan/SKILL.md)
**Feature:** 0000070-aws-infrastructure
**Component:** aws-hosting
**Decided by:** agent
**File:** `docs/adr/0061-aws-layout.md`
**Date:** 2026-12-31T12:24:28Z

## Context

The north star asks for one partner on a hosted AWS service. The agent has no AWS account, so checks must run without one. The dispatcher and the portal refuse a clear-text Svix beyond loopback, and Svix serves no TLS (ADR-0047). `core-api` and the portal each need to run as one process.

## Decision

- CloudFormation templates describe everything. `registry.yaml` comes first, then `system.yaml`, then one `partner.yaml` stack for each partner.
- Each service runs on Amazon ECS with AWS Fargate, from the images of ADR-0059.
- The hub task runs Svix, the dispatcher, the portal, and a collector. They share loopback, so no clear text leaves the task.
- The API task runs `core-api` and a collector. Its outbox sits on Amazon EFS.
- A partner task runs the receiver, the BFF, the site, and a collector. The stack comes after the partner registers, because the receiver needs the signing secret.
- A deploy stops the old task before it starts the new one, so two never share state. A new version that fails its health check goes back to the last one.
- One load balancer takes HTTPS for all host names. Its subnets hold nothing else, and `TRUSTED_PROXY_ADDRESSES` lists them (ADR-0060).
- Tasks sit in public subnets with public addresses, and take calls from the balancer only. No NAT gateway exists.
- The operator makes one secret for the system before the deploy. No template holds a secret value.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Terraform | Common, with a plan step | Its checks need provider downloads, and its state needs a home | `cfn-lint` holds the AWS schemas, and AWS keeps the state |
| AWS CDK | TypeScript, as in the services | A large dependency that writes the same templates | Three templates are short enough to read |
| One task for each service | A deploy of the portal leaves Svix alone | Svix needs a TLS proxy in front of it | A short stop is fine for one partner. The queue and the outbox keep the events |
| NAT gateway and private tasks | No public address on a task | A fixed cost each hour, and the first partner is a trial | The security groups close the tasks. A later row can change it |

## Affected Components

| Component | Impact |
|-----------|--------|
| aws-hosting | New component with the templates and their checks |

## Consequences

**Positive:**
- One command creates each part, and one deletes it.
- A second partner needs one more stack.

**Negative:**
- A deploy of the portal also stops Svix for a short time.
- Each task runs once, so a deploy or a fault stops its service for a short time.

**Risks:**
- No one has run the templates on AWS yet.

## Related ADRs

- ADR-0059 - related-to
- ADR-0060 - related-to
- ADR-0052 - extends
