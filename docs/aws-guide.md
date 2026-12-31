# AWS deploy guide

> This guide takes you from an empty AWS account to a delivered webhook, and back to an empty account. Three CloudFormation stacks hold everything except two secrets (ADR-0061).

Run every command in one terminal at the repo root. The guide holds no account ID, key, or secret.

| Stack | Template | Holds |
|-------|----------|-------|
| `webhooks-registry` | `registry.yaml` | The image repositories |
| `webhooks` | `system.yaml` | The network, the load balancer, the bus, the queue, Svix with its stores, `core-api`, and the portal |
| `webhooks-acme` | `partner.yaml` | The receiver, the BFF, and the site of one partner |

## Cost

AWS bills these from the start, with or without traffic:

- The load balancer and each public IPv4 address.
- Three tasks on AWS Fargate.
- One small PostgreSQL database and one small Valkey node.
- Each secret in AWS Secrets Manager.
- Each CloudWatch alarm and each log metric.

AWS also bills storage, logs, and traces by use. [Delete everything](#delete-everything) stops the bill.

## Before you start

You need these:

- An AWS account, and a profile that may create every resource above. The stacks also create IAM roles.
- A public hosted zone in Amazon Route 53 for your domain.
- AWS CLI v2, Docker, Node 22.12 or later, `curl`, `jq`, and `openssl`.

1. Set these values. `{domain}` is the hosted zone domain or a name under it, such as `hooks.example.com`. Each service gets one name under it. `{address}` gets an email for each alarm.

   ```sh
   export AWS_PROFILE={profile}
   export AWS_REGION={region}
   export DOMAIN={domain}
   export ZONE_ID={hosted-zone-id}
   export IMAGE_TAG=$(sed -n 's/^version: "\(.*\)"/\1/p' product.yml)
   export ALARM_EMAIL={address}
   ```

2. Make a private folder for the secret files.

   ```sh
   export SECRETS=$HOME/webhooks-secrets
   mkdir -m 700 $SECRETS
   ```

3. Install the packages, then check that Amazon ECS has its role in the account. The second command makes the role if none exists.

   ```sh
   npm ci
   aws iam get-role --role-name AWSServiceRoleForECS > /dev/null 2>&1 || aws iam create-service-linked-role --aws-service-name ecs.amazonaws.com
   ```

## Push the images

1. Create the repositories, and read their address.

   ```sh
   aws cloudformation deploy --stack-name webhooks-registry --template-file src/aws-hosting/templates/registry.yaml
   export REGISTRY=$(aws cloudformation describe-stacks --stack-name webhooks-registry --query "Stacks[0].Outputs[?OutputKey=='Registry'].OutputValue" --output text)
   ```

2. Build the six images for AWS, then sign Docker in.

   ```sh
   IMAGE_PLATFORM=linux/amd64 npm run images
   aws ecr get-login-password | docker login --username AWS --password-stdin ${REGISTRY%%/*}
   ```

3. Push them.

   ```sh
   for service in core-api webhook-dispatcher partner-portal partner-receiver partner-bff partner-site; do
     docker tag svix-webhooks-experiment/$service:$IMAGE_TAG $REGISTRY/$service:$IMAGE_TAG
     docker push $REGISTRY/$service:$IMAGE_TAG
   done
   ```

4. Copy the Svix image and the collector image. AWS then never waits for Docker Hub.

   ```sh
   docker buildx imagetools create --tag $REGISTRY/svix-server:v1.105.0 svix/svix-server:v1.105.0@sha256:f6f562e4a5da5203ed7e974ff40f1764411f71c72b9bbe42101d809eddf7fee0
   docker buildx imagetools create --tag $REGISTRY/aws-otel-collector:v0.51.0 amazon/aws-otel-collector:v0.51.0@sha256:955e240b27d7fd3c7995fd937db4b963975948eb553f656d8c37a564e5b5e07d
   ```

## Create the system

1. Make the system secret, and store it in AWS Secrets Manager.

   ```sh
   npm run -s make-secrets system > $SECRETS/system.json
   export SYSTEM_SECRET=$(aws secretsmanager create-secret --name webhooks/system --secret-string file://$SECRETS/system.json --query ARN --output text)
   ```

2. Create the stack. The command waits for the database, which takes the longest. AWS keeps one day of database backups. On a paid plan, add `BackupDays=7` for a week.

   ```sh
   aws cloudformation deploy --stack-name webhooks --disable-rollback --template-file src/aws-hosting/templates/system.yaml --capabilities CAPABILITY_IAM --parameter-overrides Domain=$DOMAIN HostedZoneId=$ZONE_ID ImageTag=$IMAGE_TAG SecretArn=$SYSTEM_SECRET AlarmEmail=$ALARM_EMAIL
   ```

3. Check both public services. Expected output: `{"status":"ok"}` twice.

   ```sh
   curl -sS https://api.$DOMAIN/health
   curl -sS https://portal.$DOMAIN/health
   ```

4. Follow [Check the alarms after the first deploy](operations-guide.md#check-the-alarms-after-the-first-deploy). AWS sends no alarm before you confirm the address.

## Add a partner

A partner stack comes after the endpoint, because the receiver needs the signing secret of that endpoint.

1. Make the partner values. Then create the partner in the portal.

   ```sh
   npm run -s make-secrets partner > $SECRETS/acme.json
   curl -sS -X POST https://portal.$DOMAIN/v1/partners -H "Authorization: Bearer $(jq -r .PORTAL_OPERATOR_TOKEN $SECRETS/system.json)" -H 'content-type: application/json' -d '{"name":"Acme"}' > $SECRETS/acme-portal.json
   export PARTNER_ID=$(jq -r .id $SECRETS/acme-portal.json)
   export PARTNER_TOKEN=$(jq -r .token $SECRETS/acme-portal.json)
   ```

2. Register the endpoint as the partner. Then add its signing secret to the partner values.

   ```sh
   export ENDPOINT_ID=$(jq --arg url https://acme-receiver.$DOMAIN/webhooks '{url: $url, auth: {type: "bearer", token: .RECEIVER_AUTH_TOKEN}}' $SECRETS/acme.json | curl -sS -X POST https://portal.$DOMAIN/v1/endpoints -H "Authorization: Bearer $PARTNER_TOKEN" -H 'content-type: application/json' -d @- | jq -r .id)
   export SIGNING_SECRET=$(curl -sS https://portal.$DOMAIN/v1/endpoints/$ENDPOINT_ID/secret -H "Authorization: Bearer $PARTNER_TOKEN" | jq -r .key)
   jq --arg key $SIGNING_SECRET '. + {RECEIVER_SIGNING_SECRET: $key}' $SECRETS/acme.json > $SECRETS/acme-full.json
   ```

3. Store the values, and create the stack. Each partner stack needs a `Slot` of its own.

   ```sh
   export PARTNER_SECRET=$(aws secretsmanager create-secret --name webhooks/acme --secret-string file://$SECRETS/acme-full.json --query ARN --output text)
   aws cloudformation deploy --stack-name webhooks-acme --disable-rollback --template-file src/aws-hosting/templates/partner.yaml --capabilities CAPABILITY_IAM --parameter-overrides PartnerName=acme Slot=1 AuthType=bearer ImageTag=$IMAGE_TAG SecretArn=$PARTNER_SECRET
   unset PARTNER_TOKEN SIGNING_SECRET
   ```

4. Give the partner a key of its own for `core-api`, and turn partner keys on.

   ```sh
   jq --arg entry $PARTNER_ID:$(openssl rand -hex 32) '. + {CORE_API_PARTNER_KEYS: $entry}' $SECRETS/system.json > $SECRETS/system-full.json
   aws secretsmanager put-secret-value --secret-id webhooks/system --secret-string file://$SECRETS/system-full.json > /dev/null
   aws cloudformation deploy --stack-name webhooks --template-file src/aws-hosting/templates/system.yaml --capabilities CAPABILITY_IAM --parameter-overrides PartnerKeys=on
   ```

For the next partner, replace `acme` and `Acme` in steps 1 to 3 with another name, and use the next `Slot`. In place of step 4, add the partner key to the system secret. The stack has no change then, so restart `core-api`.

```sh
jq --arg entry $PARTNER_ID:$(openssl rand -hex 32) '.CORE_API_PARTNER_KEYS += "," + $entry' $SECRETS/system-full.json > $SECRETS/system-next.json
mv $SECRETS/system-next.json $SECRETS/system-full.json
aws secretsmanager put-secret-value --secret-id webhooks/system --secret-string file://$SECRETS/system-full.json > /dev/null
export CLUSTER=$(aws cloudformation describe-stacks --stack-name webhooks --query "Stacks[0].Outputs[?OutputKey=='Cluster'].OutputValue" --output text)
export API_SERVICE=$(aws cloudformation describe-stack-resource --stack-name webhooks --logical-resource-id ApiService --query StackResourceDetail.PhysicalResourceId --output text)
aws ecs update-service --cluster $CLUSTER --service $API_SERVICE --force-new-deployment > /dev/null
```

The folder in `$SECRETS` holds every secret as plain text. After the first event arrives, move its files to a password manager and delete them. AWS Secrets Manager keeps its own copy. Put the files back before you add another partner.

## Invite a partner with its own receiver

This partner needs no stack. In a fresh terminal, repeat step 1 of [Before you start](#before-you-start), and run `export SECRETS=$HOME/webhooks-secrets`. If you moved the secret files away, put them back in `$SECRETS` first. The developer of the partner follows the developer page of the portal, which leads to a verified webhook in about 15 minutes.

1. Create the partner in the portal. Replace `Globex` and `globex` with its name.

   ```sh
   (umask 077 && curl -sS -X POST https://portal.$DOMAIN/v1/partners -H "Authorization: Bearer $(jq -r .PORTAL_OPERATOR_TOKEN $SECRETS/system.json)" -H 'content-type: application/json' -d '{"name":"Globex"}' > $SECRETS/globex-portal.json)
   export PARTNER_ID=$(jq -r .id $SECRETS/globex-portal.json)
   echo $PARTNER_ID
   ```

   The last command prints an id that starts with `app_`. If it prints anything else, stop and read the reply in `$SECRETS/globex-portal.json`. A wrong id in step 2 stops `core-api`.

2. If the partner writes its own customers and orders, give it a key for `core-api`. If no partner has a key yet, follow step 4 of [Add a partner](#add-a-partner). If one has a key, run the commands after that step instead, because step 4 would delete its key. Both start `core-api` again, which deletes its records (ADR-0004). Then print the key for this partner.

   ```sh
   jq -r .CORE_API_PARTNER_KEYS $SECRETS/system-full.json | tr , '\n' | grep "^$PARTNER_ID:" | cut -d : -f 2
   ```

3. Print the partner token and the address of the page. Send the token, and the key if there is one, with the address `https://api.{domain}/openapi.yaml` of the `core-api` contract. Use a channel that you use for passwords.

   ```sh
   jq -r .token $SECRETS/globex-portal.json
   echo https://portal.$DOMAIN/developers
   ```

4. Delete `$SECRETS/globex-portal.json`. The portal never shows a token again, but it can replace a lost one with `POST /v1/partners/{partnerId}/token`.

## Send an event

1. Create a product. Expected output: JSON with an `id`.

   ```sh
   curl -sS -X POST https://api.$DOMAIN/api/v1/products -H "x-api-key: $(jq -r .CORE_API_KEYS $SECRETS/system.json)" -H 'content-type: application/json' -d '{"name":"First product","price":{"amount":100,"currency":"GBP"}}'
   ```

2. Print the sign-in token of the partner site. Open `https://acme.{domain}` in a browser, and sign in with it. Expected output: the list shows `product.created`.

   ```sh
   jq -r .BFF_SIGN_IN_TOKEN $SECRETS/acme.json
   ```

3. In the CloudWatch console, open **X-Ray traces**, then **Traces**. Expected output: one trace holds `core-api` and `webhook-dispatcher`.

## If something fails

The first deploy of a stack keeps what it made, so you can read the logs. If a later deploy fails its health check, AWS returns to the last version.

1. List the faults of a stack.

   ```sh
   aws cloudformation describe-stack-events --stack-name webhooks --query "StackEvents[?contains(ResourceStatus, 'FAILED')].[LogicalResourceId, ResourceStatusReason]" --output table
   ```

2. Read the logs of the containers. A service names each bad setting there. For a partner, use `webhooks-acme` as the stack name.

   ```sh
   aws logs tail $(aws cloudformation describe-stack-resource --stack-name webhooks --logical-resource-id Logs --query StackResourceDetail.PhysicalResourceId --output text) --since 30m
   ```

A first deploy that failed leaves a stack in `CREATE_FAILED`. Delete it with `aws cloudformation delete-stack`, then create it again.

## Move to another version

1. Check out the code of that version. In another terminal, set the values from [Before you start](#before-you-start) again. They read the version as `IMAGE_TAG`. Then run `npm ci`.
2. Follow [Push the images](#push-the-images). The registry refuses a second image with the same tag. So in step 4, skip each image whose tag the registry already holds.
3. Move the system, then each partner. Every other parameter keeps its value.

   ```sh
   aws cloudformation deploy --stack-name webhooks --template-file src/aws-hosting/templates/system.yaml --capabilities CAPABILITY_IAM --parameter-overrides ImageTag=$IMAGE_TAG AlarmEmail=$ALARM_EMAIL
   aws cloudformation deploy --stack-name webhooks-acme --template-file src/aws-hosting/templates/partner.yaml --capabilities CAPABILITY_IAM --parameter-overrides ImageTag=$IMAGE_TAG
   ```

Each service stops for a short time. The queue, the outbox, and Svix keep the events for it.

## Delete everything

These commands delete all data. Delete the partner stacks first, because they use the system stack.

1. In another terminal, set the values from [Before you start](#before-you-start) again. A delete in the wrong region or account reports no fault. Expected output of this check: `webhooks`.

   ```sh
   aws cloudformation describe-stacks --stack-name webhooks --query 'Stacks[0].StackName' --output text
   ```

2. Delete the stacks. Repeat the first two lines for each other partner.

   ```sh
   aws cloudformation delete-stack --stack-name webhooks-acme
   aws cloudformation wait stack-delete-complete --stack-name webhooks-acme
   aws cloudformation delete-stack --stack-name webhooks
   aws cloudformation wait stack-delete-complete --stack-name webhooks
   aws cloudformation delete-stack --stack-name webhooks-registry
   aws cloudformation wait stack-delete-complete --stack-name webhooks-registry
   ```

3. Delete the secrets and the local files. Repeat the first line for each other partner.

   ```sh
   aws secretsmanager delete-secret --secret-id webhooks/acme --force-delete-without-recovery
   aws secretsmanager delete-secret --secret-id webhooks/system --force-delete-without-recovery
   rm -r $SECRETS
   ```

4. A deleted database leaves a snapshot, which AWS bills. List the snapshots, then delete each one whose name starts with `webhooks-snapshot-`.

   ```sh
   aws rds describe-db-snapshots --snapshot-type manual --query 'DBSnapshots[].DBSnapshotIdentifier' --output text
   aws rds delete-db-snapshot --db-snapshot-identifier {snapshot-name}
   ```

5. In the Route 53 console, delete the `CNAME` record under your domain whose name starts with `_`. It proved the domain for the certificate, and it costs nothing.
