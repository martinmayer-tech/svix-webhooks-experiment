# Operations guide

> This guide tells an operator what to do before, during, and after an alarm of the hosted system (ADR-0065). The [AWS deploy guide](aws-guide.md) creates that system.

## Set the values

The commands need the AWS CLI v2 and `jq`. Run them in one terminal.

```sh
export AWS_PROFILE={profile}
export AWS_REGION={region}
export LOGS=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='LogGroup'].OutputValue" --output text)
```

## Check the alarms after the first deploy

An alarm that nobody gets is worth nothing, so check the whole way once.

1. Open the email from AWS Notifications, and select **Confirm subscription**. AWS sends no alarm before that.
2. Put a test message in the dead-letter queue. Expected result: an email about `webhooks-dead-letters` within a few minutes.

   ```sh
   export DEAD_LETTERS=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='DeadLetterQueueUrl'].OutputValue" --output text)
   aws sqs send-message --queue-url $DEAD_LETTERS --message-body '{}'
   ```

3. Write a test line to the log. Expected result: an email about `webhooks-lost-events`.

   ```sh
   aws logs create-log-stream --log-group-name $LOGS --log-stream-name alarm-check
   aws logs put-log-events --log-group-name $LOGS --log-stream-name alarm-check --log-events "$(jq -nc '[{timestamp: (now * 1000 | floor), message: ({level: 50, msg: "event dropped in a check"} | tojson)}]')"
   ```

4. Empty the dead-letter queue. This deletes every message in it, so run it only now. Expected result: a second email, because the alarm ends.

   ```sh
   aws sqs purge-queue --queue-url $DEAD_LETTERS
   ```

5. Wait 15 minutes, then list the alarms. Expected output: `OK` beside each name. `INSUFFICIENT_DATA` means that AWS has no such metric, so that alarm cannot start.

   ```sh
   aws cloudwatch describe-alarms --alarm-name-prefix webhooks- --query 'MetricAlarms[].[AlarmName, StateValue]' --output table
   ```

6. After the first event, open the dashboard. Expected result: a line in each graph. An empty graph means a wrong metric name. The 4xx and 5xx lines stay empty until a first error.

## Look around

- **Dashboard:** in the CloudWatch console, open **Dashboards**, then `webhooks`. It shows the alarms, the events, the requests, the tasks, and the last error lines.
- **Traces:** open **X-Ray traces**, then **Traces**. Search for `annotation.event_id = "{event-id}"` to find one event.
- **Errors:** this command lists the error lines of the last hour. For a partner, use the log group of its stack.

  ```sh
  aws logs filter-log-events --log-group-name $LOGS --start-time $(($(date +%s) - 3600))000 --filter-pattern '{ $.level >= 50 }' --query 'events[].[logStreamName, message]' --output text
  ```

## Act on an alarm

Each name below follows the name of the stack, as in `webhooks-lost-events`.

### lost-events

A service dropped an event, so no partner gets it. Find the line in the error list.

Before any repair, save the records that you must write again. The line names the event, not the record. Find the record in `core-api` by its type, and by a `createdAt` or `updatedAt` near the time of the line. A start or a deploy of the API task deletes every record (ADR-0004).

| Message | Cause | Repair |
|---------|-------|--------|
| `event outbox full, oldest event of the largest owner dropped` | The bus was away for longer than 10,000 events | Repair the bus, as in [outbox-faults](#outbox-faults) |
| `event dropped, entry over 262144 bytes` | One record is too large for an event | Shorten the record |
| `event dropped after 5 tries` | The bus refused the event itself | Read the `eventType`, and compare the event with its schema |
| `event outbox closed, event dropped` | A write came while `core-api` stopped | No fault to repair. Write each of those records again |
| `event outbox closed with events left` | `core-api` stopped with a broken outbox file | Repair the file, as in [outbox-faults](#outbox-faults) |
| `event outbox file read, damaged lines skipped` | The host of the task failed during a write | Compare the last records with the partner |

After the repair, write each saved record again through `core-api`. Each write makes another event.

### outbox-faults

`core-api` keeps its events, because it cannot send them or save them. It tries again every 30 s at most.

1. Read the `reason` in the line `event bus call failed, events wait`.
2. For `AccessDeniedException` or `ResourceNotFoundException`, someone edited the role or the bus. Compare the stack with AWS. Then undo each difference by hand, because a deploy of the same template repairs nothing.

   ```sh
   aws cloudformation detect-stack-drift --stack-name webhooks
   aws cloudformation describe-stack-resource-drifts --stack-name webhooks --stack-resource-drift-status-filters MODIFIED DELETED --query 'StackResourceDrifts[].[LogicalResourceId, StackResourceDriftStatus, PropertyDifferences]' --output json
   ```

   The first command works in the background. Wait a minute before the second one.

3. For any other reason, check the AWS Health Dashboard for Amazon EventBridge.
4. For the line `event outbox file fault, events wait in memory only`, do not start the task again. The events sit in its memory only. Check Amazon EFS first. The fault has ended when this command prints a line that is later than the fault.

   ```sh
   aws logs filter-log-events --log-group-name $LOGS --start-time $(($(date +%s) - 3600))000 --filter-pattern '"event outbox file works again"' --query 'events[].message' --output text
   ```

### dead-letters

An event failed 20 times, or EventBridge could not put it in the dispatch queue. It now waits in the dead-letter queue, and Amazon SQS deletes it 14 days after it first arrived.

1. Find the cause in the error list. Each try of the dispatcher writes one of these lines.

   | Message | Cause | Repair |
   |---------|-------|--------|
   | `event refused: body failed validation, message kept for retry` | `core-api` and the dispatcher run different versions, or another program wrote to the bus | Deploy one version of both |
   | `no application for the partner, message kept for retry` | A partner key names a partner that the portal does not hold | Correct `CORE_API_PARTNER_KEYS` in the system secret, and start the API task again |
   | `dispatch failed, message kept for retry` | Svix refused the event, or did not answer | Follow [failed-events](#failed-events) |

2. Then follow [Send stuck events back](#send-stuck-events-back). An event with a wrong partner id has no repair, so delete it there and write its record again.

### failed-events

Svix refuses events, or does not answer. The dispatcher also counts each event that it refuses itself. About 5 minutes stay before the first event moves to the dead-letter queue.

1. Check the Svix database and the Valkey node on the dashboard.
2. Read the lines of Svix.

   ```sh
   aws logs tail $LOGS --log-stream-name-prefix svix --since 30m
   ```

3. If both stores are healthy, [start the hub task again](#start-a-task-again).
4. If you restored the database from a backup, [replay the period](#replay-a-period).

### old-events

The dispatcher does not read the queue. The queue keeps each event for up to 14 days.

1. Look for `poll failed` in the error list. It names the cause.
2. If the list has no such line, [start the hub task again](#start-a-task-again).

### api-down

`core-api` does not answer, so nobody can write. Its outbox file keeps the waiting events until it starts.

1. List the last events of the service.

   ```sh
   export CLUSTER=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='Cluster'].OutputValue" --output text)
   export SERVICE=$(aws cloudformation describe-stack-resource --stack-name webhooks --logical-resource-id ApiService --query StackResourceDetail.PhysicalResourceId --output text)
   aws ecs describe-services --cluster $CLUSTER --services $SERVICE --query 'services[0].events[:5].message' --output text
   ```

2. Read the last lines of the container. A service names each bad setting there.

   ```sh
   aws logs tail $LOGS --log-stream-name-prefix core-api --since 30m
   ```

### hub-down

The portal, the dispatcher, and Svix share one task. Partners get no webhook until it starts, and the queue keeps the events. Follow the steps of [api-down](#api-down) with `HubService` and the prefixes `svix`, `webhook-dispatcher`, and `partner-portal`.

### partner-down

One partner task does not answer. Svix keeps its events and tries again for about 28 hours. Follow the steps of [api-down](#api-down) and keep its `CLUSTER` command. For `SERVICE`, use the stack `webhooks-{partner}` and `PartnerService`. For the log, set `LOGS` with the stack `webhooks-{partner}`, and use the prefixes `partner-receiver`, `partner-bff`, and `partner-site`. Set `LOGS` back afterwards. If the task was away for longer, the partner replays its failed deliveries in the portal.

### server-errors

The services answered 5 or more calls with a server error. The error list names the service in its log stream. Open the trace of a call to see which part failed.

### no-answer

The load balancer had no working service for 5 or more calls. A deploy can cause this once. If the alarm comes back, a task stops again and again. Follow the steps of [api-down](#api-down) for each service.

### database-space

The Svix database fills up. Raise `AllocatedStorage` in `system.yaml`, and [deploy it](#deploy-an-edited-template). AWS grows the disk with no stop.

### stopped-queue

Svix cannot read its queue in Valkey, so no partner gets a webhook. The dispatcher sees no fault, because Svix still takes its events.

1. Check the Valkey node on the dashboard. Wait until it works again.
2. If the alarm lasts, the node came back empty, and Svix does not notice. [Start the hub task again](#start-a-task-again).
3. The node lost its waiting events. [Replay the period](#replay-a-period).

### retry-memory

Valkey holds one entry for each waiting retry, so a partner that fails for long fills it. At 100% it can drop retries.

1. In the portal, find the endpoint with failed deliveries, and call its owner.
2. If the retries must stay, raise `CacheNodeType` in `system.yaml`, and [deploy it](#deploy-an-edited-template).

### api-memory

`core-api` keeps its records in memory (ADR-0004). Raise `Memory` of the API task in `system.yaml` to `1024` or `2048`, and [deploy it](#deploy-an-edited-template). The task then starts with no records.

### hub-memory

Raise `Memory` of the hub task in `system.yaml` to `2048`, `3072`, or `4096`, and [deploy it](#deploy-an-edited-template).

### lost-traces

A service cannot reach the collector in its task, or the collector cannot reach AWS X-Ray. Events still flow. Read the lines of the collector. For a partner, use the log group of its stack.

```sh
aws logs tail $LOGS --log-stream-name-prefix collector --since 30m
```

## Send stuck events back

Repair the cause first. An event that comes back too early uses up its tries again.

1. Read the addresses of the two queues.

   ```sh
   export DEAD_LETTERS=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='DeadLetterQueueUrl'].OutputValue" --output text)
   export DEAD_LETTERS_ARN=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='DeadLetterQueueArn'].OutputValue" --output text)
   export QUEUE_ARN=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='DispatchQueueArn'].OutputValue" --output text)
   ```

2. List up to 10 stuck events. Expected output: one line for each, with its message id, time, event id, type, and partner. A `-` means that the message lacks the value. The command changes nothing and prints no customer data.

   ```sh
   aws sqs receive-message --queue-url $DEAD_LETTERS --max-number-of-messages 10 --visibility-timeout 0 --output json | jq -r '.Messages[]? | .MessageId as $m | ((.Body | fromjson? | objects) // {}) | [$m, (.time? // "-"), (.detail.id? // "-"), (.detail.type? // "-"), (.detail.partnerId? // "every partner")] | @tsv'
   ```

3. If an event has no repair, delete it. Put its message id from step 2 in the first line. Expected output: none.

   ```sh
   export MESSAGE_ID={message-id}
   aws sqs delete-message --queue-url $DEAD_LETTERS --receipt-handle "$(aws sqs receive-message --queue-url $DEAD_LETTERS --max-number-of-messages 10 --visibility-timeout 5 --output json | jq -re --arg id $MESSAGE_ID '.Messages[]? | select(.MessageId == $id) | .ReceiptHandle')"
   ```

   If the command fails, wait 5 seconds and run it again. Amazon SQS returns up to 10 events in any order.

4. Send all stuck events back to the dispatch queue. Expected output: a `TaskHandle`.

   ```sh
   aws sqs start-message-move-task --source-arn $DEAD_LETTERS_ARN --destination-arn $QUEUE_ARN
   ```

5. Check the move. Expected output: `COMPLETED`, and the number of events. For `FAILED`, the output holds the reason, and the events stay where they are.

   ```sh
   aws sqs list-message-move-tasks --source-arn $DEAD_LETTERS_ARN
   ```

The `dead-letters` alarm ends within a few minutes. An event that a partner already got does not reach it again, because Svix refuses a second message with the same event id.

## Replay a period

The event bus keeps a copy of each event for 14 days. Replay a period after one of these faults:

- AWS replaced or restarted the Valkey node. An email from Amazon ElastiCache names the node, or the alarm [stopped-queue](#stopped-queue) starts. The node loses each waiting event and each waiting retry.
- You restored the Svix database from a backup.

The dispatcher asks Svix about each replayed event, and sends only what is missing:

- **After a Valkey fault:** a partner that has an event gets no second one.
- **After a restore:** Svix forgot each webhook that is younger than the backup, so partners get those events again. The `svix-id` differs, and the `id` in the body stays the same. Tell each partner before you start.

A replay shares the dispatch queue with live events. With 1,000 partners, each replayed product or category event takes the dispatcher about 5 seconds, so [old-events](#old-events) can start. Replay a long period in parts of up to 500 events, the latest part first. For more events, [raise the limit](capacity-guide.md#raise-the-limit) before you start.

1. Repair the fault, and [start the hub task again](#start-a-task-again). Svix reads an empty queue only after a fresh start. Then wait 10 minutes. Amazon EventBridge can add an event to the archive with a delay.
2. Read the three addresses.

   ```sh
   export ARCHIVE_ARN=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='EventArchiveArn'].OutputValue" --output text)
   export BUS_ARN=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='EventBusArn'].OutputValue" --output text)
   export RULE_ARN=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='EventRuleArn'].OutputValue" --output text)
   ```

3. Set the period in UTC. The parts together start 30 hours before the fault, because Svix tries an event for about 28 hours. They end at the time of the repair. For a restored database, start at the time of the backup.

   ```sh
   export FROM={from, as in 2026-12-30T09:00:00Z}
   export TO={to, as in 2026-12-31T15:00:00Z}
   ```

4. Start the replay. Expected output: `STARTING`.

   ```sh
   aws events start-replay --replay-name "repair-$(date -u +%Y%m%d%H%M%S)" --event-source-arn $ARCHIVE_ARN --event-start-time $FROM --event-end-time $TO --destination "{\"Arn\":\"$BUS_ARN\",\"FilterArns\":[\"$RULE_ARN\"]}" --query State --output text
   ```

5. Check the replay. Expected output: `COMPLETED` beside its name. Then wait until the dashboard shows an empty dispatch queue. Go back to step 3 for the next part.

   ```sh
   aws events list-replays --event-source-arn $ARCHIVE_ARN --query 'Replays[].[ReplayName, State]' --output text
   ```

6. Count the events that went out again. Expected output: one line for each, with the number of endpoints in `resent`.

   ```sh
   aws logs filter-log-events --log-group-name $LOGS --start-time $(($(date +%s) - 3600))000 --filter-pattern '"goes out again"' --query 'events[].message' --output text
   ```

7. Replay the whole period again 11 hours later. A lost retry looks like a waiting one until its time comes, and the longest wait is 10 hours.

Svix tries a resent event once. If the partner refuses it, the partner sees it as failed in the portal, and can replay it there.

## Deploy an edited template

Check out the version that runs now, and edit `system.yaml` there. Commit the edit, or the next deploy undoes it. Every parameter keeps its value.

```sh
aws cloudformation deploy --stack-name webhooks --template-file src/aws-hosting/templates/system.yaml --capabilities CAPABILITY_IAM
```

## Start a task again

Set `CLUSTER` and `SERVICE` as in [api-down](#api-down). For the hub task, put `HubService` in place of `ApiService`. Check `echo $SERVICE` first, because a start of the API task deletes every record (ADR-0004). Then run this command. The service stops for about a minute.

```sh
aws ecs update-service --cluster $CLUSTER --service $SERVICE --force-new-deployment > /dev/null
```
