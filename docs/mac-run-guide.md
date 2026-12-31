# Mac run guide

> This doc lists the checks that the cloud session can't run. Run each one on the Mac.

## Before you start

1. Install Node 22 and npm 10. The tests of the sample receivers also need Python 3.9, PHP 8, and Java 17, or later versions.
   `brew install php openjdk` adds the last two.
2. Run `npm ci` at the repo root.

## Checks

| Check | Command | Reason | Component |
|-------|---------|--------|-----------|
| Full suite on macOS | `npm run lint && npm run typecheck && npm test && npm run test:system` | CI and the cloud session run Linux only | all |
| EventBridge bus check | Follow the steps in [EventBridge bus check](#eventbridge-bus-check) | CI and the cloud session have no AWS account (ADR-0011) | core-api |
| Svix dispatch check | Follow the steps in [Svix dispatch check](#svix-dispatch-check) | CI and the cloud session have no AWS account and no Docker daemon (ADR-0013, ADR-0015) | webhook-dispatcher |
| Partner portal check | Follow the steps in [Partner portal check](#partner-portal-check) | CI and the cloud session have no Docker daemon, and CI can't test Docker Desktop networking (ADR-0018, ADR-0019) | partner-portal |
| Partner kit check | Follow the steps in [Partner kit check](#partner-kit-check) | The cloud session cannot open a public tunnel (ADR-0066) | partner-portal |
| Partner receiver and BFF check | Follow the steps in [Partner receiver and BFF check](#partner-receiver-and-bff-check) | CI and the cloud session have no Docker daemon, and CI can't test Docker Desktop networking (ADR-0019, ADR-0020) | partner-receiver, partner-bff |
| Partner site check | Follow the steps in [Partner site check](#partner-site-check) | CI runs Chromium only, and the cloud session has no Docker daemon or desktop browser (ADR-0019, ADR-0024) | partner-site |
| AWS deploy | Follow the [AWS deploy guide](aws-guide.md), then the first check of the [operations guide](operations-guide.md) and one [replay](operations-guide.md#replay-a-period) | CI and the cloud session have no AWS account (ADR-0061) | aws-hosting |
| CloudWatch tracing check | Follow the steps in [CloudWatch tracing check](#cloudwatch-tracing-check) | CI and the cloud session hold no AWS credential, so only the Mac exports spans to AWS (ADR-0027, ADR-0028) | tracing |

## North-star coverage

This table maps each north-star item to the specs that prove it in CI and to the Mac checks that cover it.

| North-star item | Cloud specs | Mac check |
|-----------------|-------------|-----------|
| A complex CRUD OpenAPI that partners would use | `src/core-api/tests/system/req-001-products-crud.spec.ts`, `src/core-api/tests/system/req-002-list-pagination.spec.ts`, `src/core-api/tests/system/req-003-validation-errors.spec.ts`, `src/core-api/tests/system/req-004-api-key-auth.spec.ts`, `src/core-api/tests/system/req-005-contract-parity.spec.ts`, `src/core-api/tests/system/req-101-categories-crud.spec.ts`, `src/core-api/tests/system/req-102-product-category-link.spec.ts`, `src/core-api/tests/system/req-103-customers-crud.spec.ts`, `src/core-api/tests/system/req-104-orders-create-and-read.spec.ts`, `src/core-api/tests/system/req-105-order-status-machine.spec.ts`, `src/core-api/tests/system/req-106-referential-integrity.spec.ts`, `src/core-api/tests/system/req-107-contract-bodies.spec.ts`, `src/end-to-end/tests/system/req-901-full-flow.spec.ts`, `src/end-to-end/tests/system/req-902-edge-cases.spec.ts` | none, because the API needs no AWS account or Docker daemon |
| A portal where partners register endpoints, with auth options for each endpoint | `src/partner-portal/tests/system/req-405-portal-page.spec.ts`, `src/partner-portal/tests/system/req-406-system-portal-flow.spec.ts`, `src/partner-portal/tests/system/req-2301-delivery-log.spec.ts`, `src/end-to-end/tests/system/req-2306-self-repair.spec.ts`, `src/partner-portal/tests/system/req-2401-endpoint-control.spec.ts`, `src/partner-portal/tests/system/req-2404-control-page.spec.ts`, `src/partner-portal/tests/system/req-2803-first-webhook.spec.ts`, `src/end-to-end/tests/system/req-2405-no-lost-event.spec.ts`, `src/end-to-end/tests/system/req-901-full-flow.spec.ts`, `src/end-to-end/tests/system/req-902-edge-cases.spec.ts` | [Partner portal check](#partner-portal-check), [Partner kit check](#partner-kit-check) |
| Each webhook has its own payload shape | `src/core-api/tests/system/req-201-system-event-flow.spec.ts`, `src/webhook-dispatcher/tests/system/req-305-system-dispatch-flow.spec.ts`, `src/end-to-end/tests/system/req-901-full-flow.spec.ts` | [Svix dispatch check](#svix-dispatch-check) |
| A BFF service, a website, and a receiving API for each partner | `src/partner-receiver/tests/system/req-506-system-receiver-flow.spec.ts`, `src/partner-site/tests/system/req-602-summary-and-list.spec.ts`, `src/partner-site/tests/system/req-603-filter-paging-detail.spec.ts`, `src/partner-site/tests/system/req-604-empty-and-error-states.spec.ts`, `src/partner-site/tests/system/req-605-system-site-flow.spec.ts`, `src/end-to-end/tests/system/req-901-full-flow.spec.ts`, `src/end-to-end/tests/system/req-902-edge-cases.spec.ts` | [Partner receiver and BFF check](#partner-receiver-and-bff-check), [Partner site check](#partner-site-check) |
| One observability system that works with OpenTelemetry | `src/tracing/tests/system/req-805-system-trace-flow.spec.ts` | [CloudWatch tracing check](#cloudwatch-tracing-check) |
| An event bus that carries the API events that become webhooks | `src/core-api/tests/system/req-201-system-event-flow.spec.ts`, `src/core-api/tests/system/nfr-201-event-delay.spec.ts`, `src/core-api/tests/system/req-1902-crash-restart.spec.ts`, `src/webhook-dispatcher/tests/system/req-305-system-dispatch-flow.spec.ts`, `src/end-to-end/tests/system/req-901-full-flow.spec.ts`, `src/end-to-end/tests/system/req-902-edge-cases.spec.ts` | [EventBridge bus check](#eventbridge-bus-check) |

## EventBridge bus check

This check proves that `core-api` delivers its events to a real Amazon EventBridge bus. The local fake in the system tests can't prove that.

The check needs these:

- AWS CLI v2.
- Node 22.
- A profile for a test AWS account. Set `AWS_PROFILE` to that profile in your shell.

The guide holds no account id, key, or secret. Replace each placeholder in braces, such as `{region}`, with your own value. Choose any `{api-key}` for the local run.

### IAM actions

The profile needs these actions.

| Stage | Actions |
|-------|---------|
| Set-up | `events:CreateEventBus`, `events:PutRule`, `events:PutTargets`, `logs:CreateLogGroup`, `logs:PutResourcePolicy` |
| Run | `events:PutEvents` on the bus |
| Check | `logs:FilterLogEvents` |
| Clean-up | `events:RemoveTargets`, `events:DeleteRule`, `events:DeleteEventBus`, `logs:DeleteLogGroup`, `logs:DeleteResourcePolicy` |

### Set up

1. Create the bus.

   ```sh
   export AWS_REGION={region}
   aws events create-event-bus --name svix-webhooks-experiment
   ```

2. Create the log group. EventBridge needs the `/aws/events/` prefix for a log group target.

   ```sh
   aws logs create-log-group --log-group-name /aws/events/svix-webhooks-experiment
   ```

3. Let EventBridge write to the log group.

   ```sh
   aws logs put-resource-policy --policy-name svix-webhooks-experiment-events --policy-document '{"Version":"2012-10-17","Statement":[{"Sid":"EventBridgeToLogs","Effect":"Allow","Principal":{"Service":["events.amazonaws.com","delivery.logs.amazonaws.com"]},"Action":["logs:CreateLogStream","logs:PutLogEvents"],"Resource":"arn:aws:logs:{region}:{account-id}:log-group:/aws/events/svix-webhooks-experiment:*"}]}'
   ```

4. Create a rule that matches every event from `core-api`.

   ```sh
   aws events put-rule --name core-api-check --event-bus-name svix-webhooks-experiment --event-pattern '{"source":["core-api"]}'
   ```

5. Send the matches to the log group.

   ```sh
   aws events put-targets --rule core-api-check --event-bus-name svix-webhooks-experiment --targets 'Id=log-group,Arn=arn:aws:logs:{region}:{account-id}:log-group:/aws/events/svix-webhooks-experiment'
   ```

### Run

1. In the first terminal, start `core-api` with the publisher on. The log shows `event publisher ready` with the bus and region.

   ```sh
   CORE_API_KEYS={api-key} EVENTS_PUBLISHER=eventbridge EVENT_BUS_NAME=svix-webhooks-experiment EVENT_OUTBOX_FILE=$HOME/core-api-outbox.jsonl AWS_REGION={region} npm start --workspace @svix-webhooks-experiment/core-api
   ```

2. In a second terminal, define four shell helpers.

   ```sh
   BASE=http://127.0.0.1:3000/api/v1
   KEY={api-key}
   post()  { curl -sS -X POST  "$BASE/$1" -H "x-api-key: $KEY" -H 'content-type: application/json' -d "$2"; }
   patch() { curl -sS -X PATCH "$BASE/$1" -H "x-api-key: $KEY" -H 'content-type: application/json' -d "$2"; }
   del()   { curl -sS -X DELETE "$BASE/$1" -H "x-api-key: $KEY" -w '%{http_code}\n'; }
   idof()  { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).id))'; }
   ```

3. Make one write of each kind. The API refuses to delete a customer that has an order, so the run creates two customers. This check has no dispatcher, so any partner id of the right form works.

   ```sh
   CAT=$(post categories '{"name":"Check","slug":"check"}' | idof)
   patch categories/$CAT '{"name":"Check two"}'
   PROD=$(post products '{"name":"Check product","price":{"amount":1000,"currency":"GBP"}}' | idof)
   patch products/$PROD '{"name":"Check product two"}'
   BUYER=$(post customers '{"partnerId":"app_check","name":"Check Buyer","email":"buyer@example.com"}' | idof)
   GONE=$(post customers '{"partnerId":"app_check","name":"Check Leaver","email":"leaver@example.com"}' | idof)
   patch customers/$GONE '{"name":"Check Leaver two"}'
   ORDER=$(post orders "{\"customerId\":\"$BUYER\",\"lines\":[{\"productId\":\"$PROD\",\"quantity\":1}]}" | idof)
   patch orders/$ORDER/status '{"status":"paid"}'
   del customers/$GONE
   del products/$PROD
   del categories/$CAT
   ```

4. Wait 10 seconds. Then press Ctrl+C in the first terminal. Before it exits, `core-api` drains the outbox one last time.

### Check

1. In the second terminal, set the region and read the log group. Events can take up to a minute to appear. If the count is short, repeat the command.

   ```sh
   export AWS_REGION={region}
   aws logs filter-log-events --log-group-name /aws/events/svix-webhooks-experiment --query 'events[].message' --output json | node -e 'const m=JSON.parse(require("fs").readFileSync(0,"utf8")).map(JSON.parse);console.log(m.length);for(const e of m)console.log(e.source,e["detail-type"])'
   ```

2. Compare the output with the expected result.

The check passes when the first line shows 12, and each event has `source` `core-api`. The `detail-type` values cover all 11 event types. Each type appears once, except `customer.created`, which appears twice. The second `customer.created` comes from the customer that the run deletes. If an event is missing, look in the `core-api` terminal for an `event bus call failed, events wait` line. It names the AWS error, and the events stay in the outbox file until the next start.

### Clean up

1. Remove the outbox file, the target, the rule, the log group, the policy, and the bus.

   ```sh
   rm $HOME/core-api-outbox.jsonl
   aws events remove-targets --rule core-api-check --event-bus-name svix-webhooks-experiment --ids log-group
   aws events delete-rule --name core-api-check --event-bus-name svix-webhooks-experiment
   aws logs delete-log-group --log-group-name /aws/events/svix-webhooks-experiment
   aws logs delete-resource-policy --policy-name svix-webhooks-experiment-events
   aws events delete-event-bus --name svix-webhooks-experiment
   ```

## Svix dispatch check

This check proves that an EventBridge rule fills a real SQS queue, and that the dispatcher turns one `core-api` event into one Svix message. The fake in the system tests can't prove that.

The check needs these:

- Everything the EventBridge bus check needs, and the bus from that check.
- Docker with the Compose plugin.
- `curl`.

Do the EventBridge bus check clean-up before you start. This check reuses the bus name `svix-webhooks-experiment`. Choose any `{db-password}` and `{jwt-secret}` for the local run.

### IAM actions

The profile needs these actions, on top of the ones for the bus check.

| Stage | Actions |
|-------|---------|
| Set-up | `sqs:CreateQueue`, `sqs:GetQueueUrl`, `sqs:GetQueueAttributes`, `sqs:SetQueueAttributes`, `events:PutRule`, `events:PutTargets` |
| Run | `sqs:ReceiveMessage`, `sqs:DeleteMessage` |
| Check | `sqs:GetQueueAttributes` |
| Clean-up | `events:RemoveTargets`, `events:DeleteRule`, `sqs:DeleteQueue` |

### Set up

1. Open two terminals at the repo root. In the second, create the bus again, then the dead-letter queue. Read its ARN.

   ```sh
   export AWS_REGION={region}
   aws events create-event-bus --name svix-webhooks-experiment
   aws sqs create-queue --queue-name svix-dispatch-dlq
   DLQ_URL=$(aws sqs get-queue-url --queue-name svix-dispatch-dlq --query QueueUrl --output text)
   DLQ_ARN=$(aws sqs get-queue-attributes --queue-url "$DLQ_URL" --attribute-names QueueArn --query Attributes.QueueArn --output text)
   ```

2. Create the dispatch queue with a redrive policy. A message moves to the dead-letter queue after 5 failed receives.

   ```sh
   aws sqs create-queue --queue-name svix-dispatch --attributes "{\"RedrivePolicy\":\"{\\\"deadLetterTargetArn\\\":\\\"$DLQ_ARN\\\",\\\"maxReceiveCount\\\":\\\"5\\\"}\"}"
   QUEUE_URL=$(aws sqs get-queue-url --queue-name svix-dispatch --query QueueUrl --output text)
   QUEUE_ARN=$(aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names QueueArn --query Attributes.QueueArn --output text)
   ```

3. Create the rule that matches every event from `core-api`.

   ```sh
   aws events put-rule --name core-api-dispatch --event-bus-name svix-webhooks-experiment --event-pattern '{"source":["core-api"]}'
   ```

4. Let the rule send to the queue. The policy limits the sender to this rule.

   ```sh
   aws sqs set-queue-attributes --queue-url "$QUEUE_URL" --attributes "{\"Policy\":\"{\\\"Version\\\":\\\"2012-10-17\\\",\\\"Statement\\\":[{\\\"Effect\\\":\\\"Allow\\\",\\\"Principal\\\":{\\\"Service\\\":\\\"events.amazonaws.com\\\"},\\\"Action\\\":\\\"sqs:SendMessage\\\",\\\"Resource\\\":\\\"$QUEUE_ARN\\\",\\\"Condition\\\":{\\\"ArnEquals\\\":{\\\"aws:SourceArn\\\":\\\"arn:aws:events:{region}:{account-id}:rule/svix-webhooks-experiment/core-api-dispatch\\\"}}}]}\"}"
   ```

5. Send the matches to the queue.

   ```sh
   aws events put-targets --rule core-api-dispatch --event-bus-name svix-webhooks-experiment --targets "Id=dispatch-queue,Arn=$QUEUE_ARN"
   ```

### Run

1. In the second terminal, start Svix and PostgreSQL. Then make a token. The command prints a `Token (Bearer):` label, and `sed` drops it.

   ```sh
   export SVIX_DB_PASSWORD={db-password}
   export SVIX_JWT_SECRET={jwt-secret}
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml up -d
   export SVIX_AUTH_TOKEN=$(docker compose -f src/webhook-dispatcher/deploy/compose.yaml exec -T svix svix-server jwt generate | tr -d '\r' | sed 's/^Token (Bearer): //')
   ```

2. In the first terminal, start `core-api` with the publisher on. The log shows `event publisher ready`.

   ```sh
   CORE_API_KEYS={api-key} EVENTS_PUBLISHER=eventbridge EVENT_BUS_NAME=svix-webhooks-experiment EVENT_OUTBOX_FILE=$HOME/core-api-outbox.jsonl AWS_REGION={region} npm start --workspace @svix-webhooks-experiment/core-api
   ```

3. In a third terminal, export `QUEUE_URL` and `SVIX_AUTH_TOKEN` with the values from the second terminal. Then start the dispatcher. The log shows `Server listening`.

   ```sh
   SQS_QUEUE_URL=$QUEUE_URL AWS_REGION={region} SVIX_SERVER_URL=http://127.0.0.1:8071 SVIX_AUTH_TOKEN=$SVIX_AUTH_TOKEN npm start --workspace @svix-webhooks-experiment/webhook-dispatcher
   ```

4. In the second terminal, create one Svix application.

   ```sh
   curl -sS -X POST http://127.0.0.1:8071/api/v1/app/ -H "Authorization: Bearer $SVIX_AUTH_TOKEN" -H 'content-type: application/json' -d '{"name":"Check partner","uid":"check-partner"}'
   ```

5. Make one product write.

   ```sh
   curl -sS -X POST http://127.0.0.1:3000/api/v1/products -H 'x-api-key: {api-key}' -H 'content-type: application/json' -d '{"name":"Check product","price":{"amount":1000,"currency":"GBP"}}'
   ```

6. Wait 30 seconds. Then press Ctrl+C in the `core-api` terminal. It drains the outbox one last time.

### Check

1. List the messages of the application.

   ```sh
   curl -sS http://127.0.0.1:8071/api/v1/app/check-partner/msg/ -H "Authorization: Bearer $SVIX_AUTH_TOKEN"
   ```

2. Check the dead-letter queue depth.

   ```sh
   aws sqs get-queue-attributes --queue-url "$DLQ_URL" --attribute-names ApproximateNumberOfMessages --query Attributes.ApproximateNumberOfMessages --output text
   ```

The check passes when the list holds one message with `eventType` `product.created`. Its `eventId` equals `payload.id`. The dead-letter queue depth is 0. If the list is empty, look in the dispatcher terminal for a `dispatch batch` line. Its counts show whether the event arrived.

### Clean up

1. Stop the dispatcher with Ctrl+C. Then remove the outbox file, the target, the rule, both queues, and the bus.

   ```sh
   rm $HOME/core-api-outbox.jsonl
   aws events remove-targets --rule core-api-dispatch --event-bus-name svix-webhooks-experiment --ids dispatch-queue
   aws events delete-rule --name core-api-dispatch --event-bus-name svix-webhooks-experiment
   aws sqs delete-queue --queue-url "$QUEUE_URL"
   aws sqs delete-queue --queue-url "$DLQ_URL"
   aws events delete-event-bus --name svix-webhooks-experiment
   ```

2. Stop the containers and delete the database volume.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v
   ```

## Partner portal check

This check proves the portal flow. A partner registers a Bearer endpoint. Svix then delivers a message to a receiver on the Mac with the Bearer header.

The check needs these:

- Docker with the Compose plugin.
- Node 22, `curl`, and `openssl`.
- Three terminals at the repo root.

The check needs no AWS account. Each step names its command and its expected output. No step writes a token to a file in the repo. Choose any `{db-password}` and `{jwt-secret}` for the local run.

Svix runs in a container, so its loopback is not the Mac loopback. Svix reaches the receiver on the Mac through the name `host.docker.internal`.

### Set up

1. In the first terminal, find the address that `host.docker.internal` resolves to inside a container. Expected output: one IPv4 address, such as `192.168.65.254` on Docker Desktop.

   ```sh
   export DOCKER_HOST_IP=$(docker run --rm --add-host=host.docker.internal:host-gateway postgres:16 getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}')
   echo $DOCKER_HOST_IP
   ```

2. Start Svix and PostgreSQL. `SVIX_WHITELIST_SUBNETS` lets Svix deliver to the host address. It is **test-only**. Never set it in production, because it allows server-side request forgery to that address. Expected output: the `postgres` and `svix` containers show `Started` or `Healthy`.

   ```sh
   export SVIX_DB_PASSWORD={db-password}
   export SVIX_JWT_SECRET={jwt-secret}
   export SVIX_WHITELIST_SUBNETS="[\"$DOCKER_HOST_IP/32\"]"
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml up -d
   ```

3. Make a Svix token and an operator token in the shell. The command prints nothing.

   ```sh
   export SVIX_AUTH_TOKEN=$(docker compose -f src/webhook-dispatcher/deploy/compose.yaml exec -T svix svix-server jwt generate | tr -d '\r' | sed 's/^Token (Bearer): //')
   export PORTAL_OPERATOR_TOKEN=$(openssl rand -base64 32)
   ```

4. Start the portal. The two `PORTAL_ALLOW_` switches let the portal register an `http` receiver on this Mac. Expected output: a log line with `Server listening` and port 3200.

   ```sh
   PORTAL_ALLOW_HTTP=true PORTAL_ALLOW_PRIVATE_HOSTS=true SVIX_SERVER_URL=http://127.0.0.1:8071 npm start --workspace @svix-webhooks-experiment/partner-portal
   ```

5. In the second terminal, start a receiver. It prints the `Authorization` header of each call. It listens on all interfaces, so Docker Engine on Linux can reach it too. Stop it when the check ends. Expected output: `receiver ready` at once.

   ```sh
   node -e 'require("http").createServer((q,s)=>{console.log("Authorization:",q.headers.authorization);s.end("ok")}).listen(4000,"0.0.0.0",()=>console.log("receiver ready"))'
   ```

### Run

1. In the third terminal, export both tokens again. Print each one in the first terminal with `echo $PORTAL_OPERATOR_TOKEN` and `echo $SVIX_AUTH_TOKEN`. Then create a partner. Expected output: JSON with `id`, `name`, `createdAt`, and `token`. The `token` starts with `pp.`.

   ```sh
   export PORTAL_OPERATOR_TOKEN={operator-token}
   export SVIX_AUTH_TOKEN={svix-token}
   curl -sS -X POST http://127.0.0.1:3200/v1/partners -H "Authorization: Bearer $PORTAL_OPERATOR_TOKEN" -H 'content-type: application/json' -d '{"name":"Check partner"}'
   ```

2. Copy the `token` and the `id` from the reply. The portal shows the token once.

3. Open `http://127.0.0.1:3200/` in a browser. Expected output: a sign-in form that asks for the partner token. Paste the token and sign in. The page shows an empty endpoint list.

4. Register a Bearer endpoint in the form.

   - URL: `http://host.docker.internal:4000/`
   - Auth type: `bearer`
   - Token: `check-bearer-secret`

   Expected output: the list shows the endpoint with auth type `bearer` and no secret.

5. In the third terminal, send a test message to the partner application. Replace `{partner-id}` with the `id` from step 1.

   ```sh
   curl -sS -X POST http://127.0.0.1:8071/api/v1/app/{partner-id}/msg/ -H "Authorization: Bearer $SVIX_AUTH_TOKEN" -H 'content-type: application/json' -d '{"eventType":"product.created","eventId":"check-1","payload":{"id":"check-1"}}'
   ```

   Expected output: JSON with `eventType` `product.created`.

### Check

1. Look at the receiver terminal. Allow a few seconds for the delivery.

The check passes when the receiver prints `Authorization: Bearer check-bearer-secret`. Svix also sends `svix-id`, `svix-timestamp`, and `svix-signature` headers.

If the receiver prints nothing, read the Svix log. A `Connect` error means Svix can't reach the receiver. A blocked-address error means `DOCKER_HOST_IP` is missing from the allowlist. Repeat set-up step 2 with the address from set-up step 1.

```sh
docker compose -f src/webhook-dispatcher/deploy/compose.yaml logs svix --tail 20
```

### Clean up

1. Stop the portal and the receiver with Ctrl+C. Then stop the containers and delete the database volume.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v
   ```

2. Unset the shell variables.

   ```sh
   unset SVIX_AUTH_TOKEN PORTAL_OPERATOR_TOKEN SVIX_WHITELIST_SUBNETS SVIX_JWT_SECRET SVIX_DB_PASSWORD DOCKER_HOST_IP
   ```

## Partner kit check

This check proves the quick start of the developer page over a public tunnel, which the cloud tests replace with a loopback address. It needs Docker with the Compose plugin, Node 22, `cloudflared`, and three terminals at the repo root. It needs no AWS account.

1. In the first terminal, start the containers with step 2 of [the portal set-up](#set-up-2). Leave out `SVIX_WHITELIST_SUBNETS`, because the tunnel has a public address. Then follow step 3 there. Print the operator token for step 3 below. Then add the event type of the test, which the dispatcher does in a full run.

   ```sh
   echo $PORTAL_OPERATOR_TOKEN
   curl -sS -X POST http://127.0.0.1:8071/api/v1/event-type/ -H "Authorization: Bearer $SVIX_AUTH_TOKEN" -H 'content-type: application/json' -d '{"name":"product.created","description":"A product was created"}'
   ```

2. Start the portal without the `PORTAL_ALLOW_` switches, so it takes public HTTPS addresses only.

   ```sh
   SVIX_SERVER_URL=http://127.0.0.1:8071 npm start --workspace @svix-webhooks-experiment/partner-portal
   ```

3. In the third terminal, create a partner with step 1 of [the portal run](#run-2). Copy the `token` from the reply.
4. Open `http://127.0.0.1:3200/developers`, and follow **Get your first webhook** with that token.

The check passes when the sample prints `The signature is right: product.created` and the portal shows `delivered`. If it fails, use the table under **If something fails** on the page.

To clean up, stop the sample, the tunnel, and the portal with Ctrl+C. Then follow [the portal clean-up](#clean-up-2).

## Partner receiver and BFF check

This check proves the partner path through a registered endpoint. Svix in a container delivers one message to the receiver on the Mac. The BFF then lists it.

The check needs these:

- Docker with the Compose plugin.
- Node 22, `curl`, and `openssl`.
- Two terminals at the repo root.

The check needs no AWS account. Each step names its command and its expected output. No step writes a token to a file. The key of the throwaway certificate sits in a temp folder, and the clean-up deletes it. Choose any `{db-password}` and `{jwt-secret}` for the local run.

The receiver listens on all interfaces, so that Svix reaches it through `host.docker.internal`. That needs TLS (ADR-0047). Svix and the BFF each trust the certificate. The BFF stays on loopback (ADR-0023).

### Set up

1. In the first terminal, find the address that `host.docker.internal` resolves to inside a container. Expected output: one IPv4 address, such as `192.168.65.254`.

   ```sh
   export DOCKER_HOST_IP=$(docker run --rm --add-host=host.docker.internal:host-gateway postgres:16 getent ahostsv4 host.docker.internal | awk 'NR==1{print $1}')
   echo $DOCKER_HOST_IP
   ```

2. Make a throwaway certificate for the receiver. Expected output: a folder path.

   ```sh
   export RECEIVER_TLS_DIR=$(mktemp -d)
   openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=receiver-check -addext 'subjectAltName=DNS:host.docker.internal,IP:127.0.0.1' -keyout "$RECEIVER_TLS_DIR/key.pem" -out "$RECEIVER_TLS_DIR/cert.pem" 2>/dev/null
   echo $RECEIVER_TLS_DIR
   ```

3. Start Svix and PostgreSQL with that address in the allowlist and that certificate as trusted. `SVIX_WHITELIST_SUBNETS` is **test-only**. Expected output: the `postgres` and `svix` containers show `Started` or `Healthy`.

   ```sh
   export SVIX_DB_PASSWORD={db-password}
   export SVIX_JWT_SECRET={jwt-secret}
   export SVIX_WHITELIST_SUBNETS="[\"$DOCKER_HOST_IP/32\"]"
   export SVIX_TRUST_FILE="$RECEIVER_TLS_DIR/cert.pem"
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml -f src/webhook-dispatcher/deploy/compose.trust.yaml up -d
   ```

4. Make a Svix token and an operator token in the shell. The command prints nothing.

   ```sh
   export SVIX_AUTH_TOKEN=$(docker compose -f src/webhook-dispatcher/deploy/compose.yaml exec -T svix svix-server jwt generate | tr -d '\r' | sed 's/^Token (Bearer): //')
   export PORTAL_OPERATOR_TOKEN=$(openssl rand -base64 32)
   ```

5. Start the portal. Expected output: a log line with `Server listening` and port 3200.

   ```sh
   PORTAL_ALLOW_PRIVATE_HOSTS=true SVIX_SERVER_URL=http://127.0.0.1:8071 npm start --workspace @svix-webhooks-experiment/partner-portal
   ```

### Run

1. In the second terminal, export both tokens and the folder again. Print each one in the first terminal with `echo`. The command prints nothing.

   ```sh
   export PORTAL_OPERATOR_TOKEN={operator-token}
   export SVIX_AUTH_TOKEN={svix-token}
   export RECEIVER_TLS_DIR={tls-folder}
   ```

2. Create a partner, and keep its id and token in the shell. Expected output: a partner id that starts with `app_`.

   ```sh
   export PARTNER_REPLY=$(curl -sS -X POST http://127.0.0.1:3200/v1/partners -H "Authorization: Bearer $PORTAL_OPERATOR_TOKEN" -H 'content-type: application/json' -d '{"name":"Receiver check partner"}')
   export PARTNER_ID=$(echo "$PARTNER_REPLY" | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).id')
   export PARTNER_TOKEN=$(echo "$PARTNER_REPLY" | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).token')
   echo $PARTNER_ID
   ```

3. Make a Bearer token, and register a Bearer endpoint on the receiver URL. Expected output: an endpoint id that starts with `ep_`.

   ```sh
   export RECEIVER_AUTH_TOKEN=$(openssl rand -hex 32)
   export ENDPOINT_ID=$(curl -sS -X POST http://127.0.0.1:3200/v1/endpoints -H "Authorization: Bearer $PARTNER_TOKEN" -H 'content-type: application/json' -d "{\"url\":\"https://host.docker.internal:3300/webhooks\",\"auth\":{\"type\":\"bearer\",\"token\":\"$RECEIVER_AUTH_TOKEN\"}}" | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).id')
   echo $ENDPOINT_ID
   ```

4. Read the endpoint signing secret from the portal, and make a read token. Expected output: `whsec_`, the first six characters of the secret.

   ```sh
   export RECEIVER_SIGNING_SECRET=$(curl -sS http://127.0.0.1:3200/v1/endpoints/$ENDPOINT_ID/secret -H "Authorization: Bearer $PARTNER_TOKEN" | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).key')
   export RECEIVER_READ_TOKEN=$(openssl rand -hex 32)
   echo ${RECEIVER_SIGNING_SECRET:0:6}
   ```

5. Start the receiver in the background. `HOST=0.0.0.0` lets Svix reach it through `host.docker.internal`. Expected output: log lines with `Server listening at https://` and `TLS is on`.

   ```sh
   export RECEIVER_AUTH_TYPE=bearer
   HOST=0.0.0.0 TLS_CERT_FILE="$RECEIVER_TLS_DIR/cert.pem" TLS_KEY_FILE="$RECEIVER_TLS_DIR/key.pem" npm start --workspace @svix-webhooks-experiment/partner-receiver &
   ```

6. Make a sign-in token, then start the BFF in the background against the receiver on loopback. Keep its default host. Expected output: a log line with `Server listening` and port 3400.

   ```sh
   export BFF_SIGN_IN_TOKEN=$(openssl rand -hex 32)
   RECEIVER_URL=https://127.0.0.1:3300 NODE_EXTRA_CA_CERTS="$RECEIVER_TLS_DIR/cert.pem" npm start --workspace @svix-webhooks-experiment/partner-bff &
   ```

7. Send one schema-valid `product.created` message to the partner application. Expected output: JSON with `eventType` `product.created`.

   ```sh
   curl -sS -X POST http://127.0.0.1:8071/api/v1/app/$PARTNER_ID/msg/ -H "Authorization: Bearer $SVIX_AUTH_TOKEN" -H 'content-type: application/json' -d '{"eventType":"product.created","eventId":"receiver-check-1","payload":{"id":"6f1c2a4e-0b7d-4c1e-9a3f-2d5b8e7c1a01","type":"product.created","occurredAt":"2026-01-01T00:00:00Z","data":{"id":"6f1c2a4e-0b7d-4c1e-9a3f-2d5b8e7c1a02","name":"Check product","price":{"amount":1000,"currency":"GBP"},"createdAt":"2026-01-01T00:00:00Z","updatedAt":"2026-01-01T00:00:00Z"}}}'
   ```

### Check

1. Allow a few seconds for the delivery. Then list the webhooks through the BFF. Expected output: JSON whose `data` holds one item with `eventType` `product.created`, `resource` `product`, and `action` `created`.

   ```sh
   curl -sS -H "Authorization: Bearer $BFF_SIGN_IN_TOKEN" http://127.0.0.1:3400/v1/webhooks
   ```

2. Read the summary through the BFF. Expected output: JSON with `total` 1 and `byEventType` `{"product.created":1}`.

   ```sh
   curl -sS -H "Authorization: Bearer $BFF_SIGN_IN_TOKEN" http://127.0.0.1:3400/v1/summary
   ```

3. Read the summary with no token, then with a foreign host name. Expected output: `401`, then `421` (ADR-0046).

   ```sh
   curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3400/v1/summary
   curl -sS -o /dev/null -w '%{http_code}\n' -H 'Host: evil.example' -H "Authorization: Bearer $BFF_SIGN_IN_TOKEN" http://127.0.0.1:3400/v1/summary
   ```

4. Start a second receiver on all interfaces with no certificate. Expected output: `HOST must be a loopback address unless TLS_CERT_FILE and TLS_KEY_FILE are set.`

   ```sh
   HOST=0.0.0.0 PORT=3301 npm start --workspace @svix-webhooks-experiment/partner-receiver
   ```

The check passes when `GET /v1/webhooks` on the BFF lists the event with `resource` `product`. Steps 3 and 4 must also print their codes and the refusal.

If the list is empty, read the receiver log lines in the second terminal. A `401` status means that the secret or the Bearer token does not match the endpoint. No request line means that Svix can't reach the receiver. Then read the Svix log. Expected output: the last 20 Svix log lines.

```sh
docker compose -f src/webhook-dispatcher/deploy/compose.yaml logs svix --tail 20
```

### Clean up

1. In the second terminal, stop the receiver and the BFF. Then unset the shell variables. Expected output: the shell reports each job as done or terminated.

   ```sh
   kill %1 %2
   unset PORTAL_OPERATOR_TOKEN SVIX_AUTH_TOKEN PARTNER_REPLY PARTNER_ID PARTNER_TOKEN ENDPOINT_ID RECEIVER_AUTH_TOKEN RECEIVER_SIGNING_SECRET RECEIVER_READ_TOKEN BFF_SIGN_IN_TOKEN RECEIVER_TLS_DIR RECEIVER_AUTH_TYPE
   ```

2. In the first terminal, stop the portal with Ctrl+C. Then stop the containers, delete the database volume and the certificate, and unset the shell variables. Expected output: the `postgres` and `svix` containers show `Removed`.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v
   rm -r "$RECEIVER_TLS_DIR"
   unset RECEIVER_TLS_DIR SVIX_TRUST_FILE SVIX_AUTH_TOKEN PORTAL_OPERATOR_TOKEN SVIX_WHITELIST_SUBNETS SVIX_JWT_SECRET SVIX_DB_PASSWORD DOCKER_HOST_IP
   ```

## Partner site check

This check proves the partner site in Safari and in Chrome. The page lists the event that Svix delivered, and shows its payload.

The check continues from the [Partner receiver and BFF check](#partner-receiver-and-bff-check). It needs that check's receiver and BFF running, with its one `product.created` message stored. Run this check after that check's Check part, and skip that check's Clean up.

The check needs these:

- The two terminals from the receiver and BFF check, and a third terminal at the repo root.
- Safari and Chrome.

Each step names its command and its expected output. No step writes a token or a secret to a file. The BFF keeps the read token server-side. The page holds the sign-in token in memory only (ADR-0046).

The site and the BFF stay on loopback. The BFF allows one CORS origin, so the set-up restarts it with the site origin `http://127.0.0.1:3500`.

### Set up

1. In the second terminal, stop the BFF that the receiver and BFF check started. Expected output: the shell reports job 2 as terminated.

   ```sh
   kill %2
   ```

2. In the same terminal, make another sign-in token and copy it to the clipboard. Then start the BFF again with the site origin. This terminal still holds the `RECEIVER_READ_TOKEN` export. Expected output: a log line with `Server listening` and port 3400.

   ```sh
   export BFF_SIGN_IN_TOKEN=$(openssl rand -hex 32)
   printf %s "$BFF_SIGN_IN_TOKEN" | pbcopy
   BFF_ALLOWED_ORIGIN=http://127.0.0.1:3500 RECEIVER_URL=https://127.0.0.1:3300 NODE_EXTRA_CA_CERTS="$RECEIVER_TLS_DIR/cert.pem" npm start --workspace @svix-webhooks-experiment/partner-bff
   ```

3. In the third terminal, start the site in the background against the BFF. Keep its default host. Expected output: a log line with `Server listening` and port 3500.

   ```sh
   SITE_BFF_URL=http://127.0.0.1:3400 npm start --workspace @svix-webhooks-experiment/partner-site &
   ```

### Run

1. In the third terminal, read the site config. Expected output: JSON with `bffUrl` `http://127.0.0.1:3400` and the 11 event types.

   ```sh
   curl -sS http://127.0.0.1:3500/config.json
   ```

2. Take the token from the clipboard, and read the BFF summary as the page does. Expected output: the header `access-control-allow-origin: http://127.0.0.1:3500`, then JSON with `total` 1.

   ```sh
   export BFF_SIGN_IN_TOKEN=$(pbpaste)
   curl -sS -i -H 'Origin: http://127.0.0.1:3500' -H "Authorization: Bearer $BFF_SIGN_IN_TOKEN" http://127.0.0.1:3400/v1/summary
   ```

3. Open `http://127.0.0.1:3500/` in Safari. Expected output: the **Partner webhooks** page with a **Sign-in token** field, and no webhook. Paste the token and select **Sign in**. Expected output: a **Summary** part and a **Webhooks** table.

4. Open `http://127.0.0.1:3500/` in Chrome. Expected output: the same page as in Safari.

### Check

Do steps 1 to 4 in Safari, then in Chrome.

1. Read the **Summary** part. Expected output: **Total** shows `1`, and the counts list shows `product.created: 1`.

2. Read the **Webhooks** table. Expected output: one row with type `product.created`, resource `product`, and action `created`.

3. Select **Open** on the row. Expected output: the **Detail** part shows the webhook id and the payload as indented JSON. The payload holds `"name": "Check product"`.

4. Select **Sign out**, then **Sign in** with a wrong token. Expected output: `Signed out.`, then `The sign-in token is not right.` No webhook shows. Then sign in with the right token again.

5. In the second terminal, stop the BFF with Ctrl+C. Then select **Refresh** in Safari and in Chrome. Expected output: each page shows `The webhook service is not reachable.` and no rows.

The check passes when the page in Safari and in Chrome lists the event with resource `product` and shows its payload. It must show no webhook while signed out.

If the page shows `The webhook service is not reachable.` before step 5, open the browser console. A CORS error means that `BFF_ALLOWED_ORIGIN` does not match the site origin. Press Ctrl+C in the second terminal, then repeat set-up step 2.

### Clean up

This clean-up replaces the clean-up of the receiver and BFF check.

1. In the third terminal, stop the site, clear the clipboard, and unset the token. Expected output: the shell reports job 1 as done or terminated.

   ```sh
   kill %1
   pbcopy < /dev/null
   unset BFF_SIGN_IN_TOKEN
   ```

2. In the second terminal, stop the receiver. The BFF stopped in check step 5. Then unset the shell variables. Expected output: the shell reports job 1 as done or terminated.

   ```sh
   kill %1
   unset PORTAL_OPERATOR_TOKEN SVIX_AUTH_TOKEN PARTNER_REPLY PARTNER_ID PARTNER_TOKEN ENDPOINT_ID RECEIVER_AUTH_TOKEN RECEIVER_SIGNING_SECRET RECEIVER_READ_TOKEN BFF_SIGN_IN_TOKEN RECEIVER_TLS_DIR RECEIVER_AUTH_TYPE
   ```

3. In the first terminal, stop the portal with Ctrl+C. Then stop the containers, delete the database volume and the certificate, and unset the shell variables. Expected output: the `postgres` and `svix` containers show `Removed`.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v
   rm -r "$RECEIVER_TLS_DIR"
   unset RECEIVER_TLS_DIR SVIX_TRUST_FILE SVIX_AUTH_TOKEN PORTAL_OPERATOR_TOKEN SVIX_WHITELIST_SUBNETS SVIX_JWT_SECRET SVIX_DB_PASSWORD DOCKER_HOST_IP
   ```

## CloudWatch tracing check

This check proves that the ADOT collector sends spans to AWS X-Ray, and that CloudWatch shows one trace across `core-api` and the dispatcher. The CI sink can't prove that.

The check joins three checks. The [Svix dispatch check](#svix-dispatch-check) gives the real EventBridge bus, rule, and SQS queues. The [Partner receiver and BFF check](#partner-receiver-and-bff-check) and the [Partner site check](#partner-site-check) give the partner services. Each service sends spans to the collector on the Mac.

The check needs these:

- Everything that those three checks need.
- A profile for a test AWS account in `~/.aws`. If the profile uses IAM Identity Center, run `aws sso login` first.
- Four terminals at the repo root.

Each step names its command and its expected output. No step writes a key, token, or secret to a file. The collector gets keys for the one profile through an env file that the shell pipes in and never writes to disk (ADR-0028). It sees no other profile. The guide pins the image by digest. Replace `{profile}` and `{region}` with your own values.

Inside its container the collector listens on all interfaces. Docker publishes its port on the Mac's `127.0.0.1` only.

### IAM actions

The profile needs the actions of the Svix dispatch check, and these.

| User | Actions |
|------|---------|
| The collector, in the run | `xray:PutTraceSegments`, `xray:PutTelemetryRecords` |
| The reader, in the check | `xray:GetTraceSummaries`, `xray:BatchGetTraces` |

### Set up

1. In the first terminal, follow set-up steps 1 to 5 of the [Svix dispatch check](#svix-dispatch-check). They create the bus, both queues, the rule, and the target. Keep this terminal open, because it holds `QUEUE_URL` and `DLQ_URL`.

2. In the first terminal, start the collector with the CloudWatch config. Expected output: a container id, then the log line `Everything is ready.`

   ```sh
   export AWS_PROFILE={profile}
   docker run -d --name ravintio-cloudwatch-collector -p 127.0.0.1:4318:4318 --env-file <(aws configure export-credentials --profile "$AWS_PROFILE" --format env-no-export) -v "$(pwd)/src/tracing/collector/cloudwatch.yaml:/etc/otel/cloudwatch.yaml:ro" -e AWS_REGION amazon/aws-otel-collector:v0.51.0@sha256:955e240b27d7fd3c7995fd937db4b963975948eb553f656d8c37a564e5b5e07d --config /etc/otel/cloudwatch.yaml
   sleep 5
   docker logs ravintio-cloudwatch-collector 2>&1 | grep -o 'Everything is ready.'
   ```

3. In the second, third, and fourth terminals, set the collector endpoint. Each service that starts in these terminals then sends spans. The command prints nothing.

   ```sh
   export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
   ```

4. Follow the Set up part of the [Partner receiver and BFF check](#partner-receiver-and-bff-check) in the second terminal. Then follow its Run steps 1 to 6 in the third terminal. Skip its Run step 7. The portal, the receiver, and the BFF now run with tracing on.

5. Follow set-up steps 1 to 3 of the [Partner site check](#partner-site-check). Use the third terminal as its second terminal, and the fourth as its third. The BFF and the site now run with tracing on.

### Run

1. In the fourth terminal, set the profile, the region, the queue, and the Svix token. Print `QUEUE_URL` in the first terminal and `SVIX_AUTH_TOKEN` in the second with `echo`. The command prints nothing.

   ```sh
   export AWS_PROFILE={profile}
   export AWS_REGION={region}
   export QUEUE_URL={queue-url}
   export SVIX_AUTH_TOKEN={svix-token}
   ```

2. In the fourth terminal, start `core-api` in the background with the publisher on. Choose any `{api-key}`. Expected output: a log line with `event publisher ready`.

   ```sh
   CORE_API_KEYS={api-key} EVENTS_PUBLISHER=eventbridge EVENT_BUS_NAME=svix-webhooks-experiment EVENT_OUTBOX_FILE=$HOME/core-api-outbox.jsonl npm start --workspace @svix-webhooks-experiment/core-api &
   ```

3. Start the dispatcher in the background. Expected output: a log line with `Server listening` and port 3100.

   ```sh
   SQS_QUEUE_URL=$QUEUE_URL SVIX_SERVER_URL=http://127.0.0.1:8071 npm start --workspace @svix-webhooks-experiment/webhook-dispatcher &
   ```

4. Create one product. Expected output: JSON with `"name":"Check product"`.

   ```sh
   curl -sS -X POST http://127.0.0.1:3000/api/v1/products -H 'x-api-key: {api-key}' -H 'content-type: application/json' -d '{"name":"Check product","price":{"amount":1000,"currency":"GBP"}}'
   ```

5. Wait one minute. X-Ray needs that long to index the spans. Expected output: the third terminal shows a receiver line with `delivery stored` and `product.created`.

### Check

Run each command in the first terminal.

1. Find the trace of the product request. Expected output: one trace id, such as `1-6763f0a1-0123456789abcdef01234567`.

   ```sh
   export TRACE_ID=$(aws xray get-trace-summaries --start-time $(($(date +%s) - 900)) --end-time $(date +%s) --filter-expression 'service("core-api")' --query 'TraceSummaries[0].Id' --output text)
   echo $TRACE_ID
   ```

2. List the segments of the trace and their annotations. Expected output: a `core-api` line and a `webhook-dispatcher` line. The `publish product.created` and `process product.created` lines show the same `event_id`. Note that value as `{event-id}`.

   ```sh
   aws xray batch-get-traces --trace-ids "$TRACE_ID" --query 'Traces[0].Segments[].Document' --output json | node -e 'const walk=(s,d)=>{console.log(" ".repeat(d)+s.name,JSON.stringify(s.annotations??{}));for(const c of s.subsegments??[])walk(c,d+2)};for(const t of JSON.parse(require("fs").readFileSync(0,"utf8")))walk(JSON.parse(t),0)'
   ```

3. Find the delivery trace of the receiver by the event id. Svix carries no trace header, so the delivery is a second trace (ADR-0027). Expected output: one trace id that differs from `TRACE_ID`.

   ```sh
   aws xray get-trace-summaries --start-time $(($(date +%s) - 900)) --end-time $(date +%s) --filter-expression 'service("partner-receiver") AND annotation.event_id = "{event-id}"' --query 'TraceSummaries[].Id' --output text
   ```

4. In the CloudWatch console for `{region}`, open **X-Ray traces**, then **Traces**. Open the trace whose id matches `TRACE_ID`. Expected output: the timeline shows the `core-api` segment and the `webhook-dispatcher` segment.

The check passes when one trace id holds `core-api` and `webhook-dispatcher` segments, and the `partner-receiver` segment carries the same event id.

If check step 1 prints `None`, read the collector log. An `AccessDeniedException` names a missing IAM action. Expected output: the last 20 collector log lines.

```sh
docker logs ravintio-cloudwatch-collector --tail 20
```

### Clean up

1. In the fourth terminal, stop the site, `core-api`, and the dispatcher. Then remove the outbox file and unset the shell variables. Expected output: the shell reports each job as done or terminated.

   ```sh
   kill %1 %2 %3
   rm $HOME/core-api-outbox.jsonl
   unset AWS_PROFILE AWS_REGION QUEUE_URL SVIX_AUTH_TOKEN OTEL_EXPORTER_OTLP_ENDPOINT
   ```

2. In the third terminal, stop the BFF with Ctrl+C. Then stop the receiver and unset the shell variables. Expected output: the shell reports job 1 as done or terminated.

   ```sh
   kill %1
   unset PORTAL_OPERATOR_TOKEN SVIX_AUTH_TOKEN PARTNER_REPLY PARTNER_ID PARTNER_TOKEN ENDPOINT_ID RECEIVER_AUTH_TOKEN RECEIVER_SIGNING_SECRET RECEIVER_READ_TOKEN BFF_SIGN_IN_TOKEN RECEIVER_TLS_DIR RECEIVER_AUTH_TYPE OTEL_EXPORTER_OTLP_ENDPOINT
   ```

3. In the second terminal, stop the portal with Ctrl+C. Then stop the containers, delete the database volume and the certificate, and unset the shell variables. Expected output: the `postgres` and `svix` containers show `Removed`.

   ```sh
   docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v
   rm -r "$RECEIVER_TLS_DIR"
   unset RECEIVER_TLS_DIR SVIX_TRUST_FILE SVIX_AUTH_TOKEN PORTAL_OPERATOR_TOKEN SVIX_WHITELIST_SUBNETS SVIX_JWT_SECRET SVIX_DB_PASSWORD DOCKER_HOST_IP OTEL_EXPORTER_OTLP_ENDPOINT
   ```

4. In the first terminal, remove the collector. Then remove the target, the rule, both queues, and the bus, and unset the shell variables. Expected output: the container name `ravintio-cloudwatch-collector`, then no error.

   ```sh
   docker rm --force ravintio-cloudwatch-collector
   aws events remove-targets --rule core-api-dispatch --event-bus-name svix-webhooks-experiment --ids dispatch-queue
   aws events delete-rule --name core-api-dispatch --event-bus-name svix-webhooks-experiment
   aws sqs delete-queue --queue-url "$QUEUE_URL"
   aws sqs delete-queue --queue-url "$DLQ_URL"
   aws events delete-event-bus --name svix-webhooks-experiment
   unset AWS_PROFILE AWS_REGION QUEUE_URL QUEUE_ARN DLQ_URL DLQ_ARN TRACE_ID
   ```
