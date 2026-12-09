# Mac run guide

> This doc lists the checks that the cloud session can't run. Run each one on the Mac.

## Before you start

1. Install Node 22 and npm 10.
2. Run `npm ci` at the repo root.

## Checks

| Check | Command | Reason | Component |
|-------|---------|--------|-----------|
| Full suite on macOS | `npm run lint && npm run typecheck && npm test && npm run test:system` | CI and the cloud session run Linux only | all |
| EventBridge bus check | Follow the steps in [EventBridge bus check](#eventbridge-bus-check) | CI and the cloud session have no AWS account (ADR-0011) | core-api |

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
   CORE_API_KEYS={api-key} EVENTS_PUBLISHER=eventbridge EVENT_BUS_NAME=svix-webhooks-experiment AWS_REGION={region} npm start --workspace @svix-webhooks-experiment/core-api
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

3. Make one write of each kind. The API refuses to delete a customer that has an order, so the run creates two customers.

   ```sh
   CAT=$(post categories '{"name":"Check","slug":"check"}' | idof)
   patch categories/$CAT '{"name":"Check two"}'
   PROD=$(post products '{"name":"Check product","price":{"amount":1000,"currency":"GBP"}}' | idof)
   patch products/$PROD '{"name":"Check product two"}'
   BUYER=$(post customers '{"name":"Check Buyer","email":"buyer@example.com"}' | idof)
   GONE=$(post customers '{"name":"Check Leaver","email":"leaver@example.com"}' | idof)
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

The check passes when the first line shows 12, and each event has `source` `core-api`. The `detail-type` values cover all 11 event types. Each type appears once, except `customer.created`, which appears twice. The second `customer.created` comes from the customer that the run deletes. If an event is missing, look in the `core-api` terminal for an `event dropped after 5 tries` line. It names the event id and type.

### Clean up

1. Remove the target, the rule, the log group, the policy, and the bus.

   ```sh
   aws events remove-targets --rule core-api-check --event-bus-name svix-webhooks-experiment --ids log-group
   aws events delete-rule --name core-api-check --event-bus-name svix-webhooks-experiment
   aws logs delete-log-group --log-group-name /aws/events/svix-webhooks-experiment
   aws logs delete-resource-policy --policy-name svix-webhooks-experiment-events
   aws events delete-event-bus --name svix-webhooks-experiment
   ```
