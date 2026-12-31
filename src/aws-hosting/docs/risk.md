# aws-hosting: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| AWS refuses something that `cfn-lint` accepts (0000070 R-001) | medium | medium | The guide creates one stack at a time. A failed first deploy keeps its logs, and a later one returns to the last version |
| The local run differs from AWS Fargate (0000070 R-002) | medium | medium | [quirks.md](quirks.md) lists each difference |
| A task has a public address (0000070 R-003) | low | high | Each task security group takes calls from the balancer only, and a unit test checks it |
| The balancer does not check a container certificate (0000070 R-004) | low | medium | Only the balancer reaches the containers, inside the network |
| The Valkey node fails and loses the waiting events and retries (0000070 R-005) | low | medium | An alarm and an email tell the operator, who replays the archive (ADR-0069) |
| Nobody replays the archive after a fault (0000069 R-003) | low | high | Two sections of the operations guide lead to the replay |
| Two tasks of `core-api` overlap during a deploy while the bus is away, and lose an event (0000070 R-007) | low | medium | The deploy rule allows no overlap, and `core-api` must stop within 15 s. No one has checked it on AWS |
| A metric name or dimension is wrong, so an alarm stays silent (0000067 R-001) | medium | high | The operations guide raises two alarms through their real metrics, and checks each graph |
| A log message changes, so its filter matches nothing (0000067 R-002) | medium | high | A unit test compares each filter with the source |
| The AWS move command refuses the dead letters that EventBridge wrote (0000067 R-004) | low | medium | The guide shows the reason, and the queue keeps the events for 14 days |
| A host fault loses the last outbox lines (0000070 R-006) | low | medium | ADR-0048 accepts the same for a power loss |
