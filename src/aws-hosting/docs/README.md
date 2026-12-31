# aws-hosting

`aws-hosting` describes the whole system on AWS in three CloudFormation templates. See [purpose.md](purpose.md).

To create the system in an AWS account, follow the [AWS deploy guide](../../../docs/aws-guide.md). For an alarm, follow the [operations guide](../../../docs/operations-guide.md).

## Lint the templates

`cfn-lint` holds the AWS resource schemas, so it needs no AWS account.

```sh
pipx install cfn-lint==1.64.0
npm run lint:templates
```

## Make secret values

```sh
npm run -s make-secrets system
npm run -s make-secrets partner
```

Each command prints new values as JSON. Send the output to a private file, never to a log.

## Run the tests

- Unit tests: `npm test -w src/aws-hosting`. They need no Docker.
- System tests: `npm run test:system -w src/aws-hosting`. They need Docker on Linux, Chromium, `curl`, `jq`, and `openssl`. On macOS they skip.

The system tests make a Docker network with the range `10.0.0.0/16`. Another network with the same range stops them.
