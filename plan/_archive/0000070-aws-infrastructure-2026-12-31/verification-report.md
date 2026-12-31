---
title: "Verification Report - 0000070-aws-infrastructure"
summary: "The containers that the templates describe carried events and survived restarts on local stand-ins."
---
# Verification Report - 0000070-aws-infrastructure

## What ran

- `cfn-lint` 1.64.0 checked the three templates with no AWS account.
- The system spec read each task definition from the templates and ran it in Docker as AWS Fargate would.
- Stand-ins took the real host names of Amazon EventBridge, Amazon SQS, AWS X-Ray, and the load balancer. PostgreSQL and Valkey ran with TLS.
- The spec registered the partner with the shell commands of the deploy guide.
- The unit and system tests ran in a clean clone.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2601 AC-1 certificate | live run, unit, system | verified | `openssl verify` took the certificate. A second container served TLS with it |
| REQ-2601 AC-2 guard folder | unit, system | verified | A second process on the host stopped. The local run kept its events with the guard on the task volume |
| REQ-2602 AC-1 valid | lint | verified | `cfn-lint` gave exit code 0 with no finding |
| REQ-2602 AC-2 closed | unit | verified | The tests read each security group, role, and container setting |
| REQ-2602 AC-3 settings match | unit, system | verified | Each service loaded its container settings, and read each one |
| REQ-2603 AC-1 whole flow | system, page | verified | The partner site showed the event, and the X-Ray stand-in got its trace |
| REQ-2603 AC-2 restarts | system | verified | A waiting retry outlasted a new hub task. An outbox event outlasted a new API task |
| REQ-2604 AC-1 secrets | unit, system | verified | A real Svix server took the made token |
| REQ-2604 AC-2 guide matches | unit, system | verified | Every name in the guide exists, and the proof ran its partner steps |

## More checks

- With a memory queue in the template, the restart test failed. With a wrong target in a balancer rule, the flow test failed.
- A copy of the Svix image to a local registry worked with the command of the guide.
- The review saw a `core-api` image take credentials from a container credentials address.
- Idle memory was at most 255 MiB for each task, and the smallest task has 512 MiB.

## Not verifiable

- Any call to AWS. This session has no AWS account of the human.
- Roles, security groups, routes, DNS, Amazon EFS, and the deploy rules of Amazon ECS.
- The `aws` commands of the guide. A stand-in took their place.
