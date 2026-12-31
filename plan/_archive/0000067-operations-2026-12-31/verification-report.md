---
title: "Verification Report - 0000067-operations"
summary: "The log filters counted real faults, and the redrive steps delivered a stuck event once."
---
# Verification Report - 0000067-operations

## What ran

- `cfn-lint` 1.64.0 checked the three templates with no AWS account.
- The system spec ran the containers of the templates, then stopped the Svix database until an event used up its tries.
- The spec ran the redrive steps of the operations guide, with a stand-in for `aws`.
- A test read the log filters from the templates and applied them to the output of the containers.
- The unit and system tests ran in a clean clone.

## Per criterion

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-2701 AC-1 outside caller | unit | verified | The span had a trace id of its own, and a link to the caller |
| REQ-2701 AC-2 local caller | unit, system | verified | The BFF and its receiver still share one trace |
| REQ-2701 AC-3 no error text | unit | verified | The span had the error status and no message |
| REQ-2702 AC-1 alarms | unit | verified | Each of the 15 alarms watches a known metric and emails at its start and end |
| REQ-2702 AC-2 log lines | unit, system | verified | A healthy run counted 1 sent event and no fault. A bus fault, a database fault, and a broken event each counted under its own metric |
| REQ-2702 AC-3 dashboard | unit | verified | It shows every alarm of the system stack and every log metric |
| REQ-2703 AC-1 redrive | system | verified | The stuck event reached the partner after the guide steps |
| REQ-2703 AC-2 no repeat | system | verified | The same event came back once more, and the partner got nothing |
| REQ-2703 AC-3 sections | unit | verified | The alarms and the sections match in both directions |

## More checks

- With the two queues swapped in the guide, the redrive test failed. With a wrong message in a filter, two unit tests failed.
- The real AWS CLI parsed the log, queue, alarm, and service commands against a local server.
- The real collector image wrote `Sender failed` on a network with no exit, which the filter counts.

## Deviation

One syntax check of the `aws sqs` commands ignored its local endpoint. It contacted an AWS address 4 times with the made-up keys `x`. TLS verification failed, so AWS received no request. The repeat run used the local server only.

## Not verifiable

- Any alarm, email, or graph on AWS. This session has no AWS account of the human.
- The AWS move command on dead letters that EventBridge wrote.
- The drift commands and the edited template deploy of the operations guide.
