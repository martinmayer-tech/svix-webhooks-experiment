# aws-hosting: dependencies

## Tools

| Tool | Use |
|------|-----|
| `cfn-lint` 1.64.0 | Checks the templates against the AWS resource schemas. CI installs it with `pipx` |
| `yaml` 2.9.1 | Reads the templates in the tests |
| `esbuild` 0.28.2 | Bundles the stand-ins and the load partners of the system tests |
| Docker | Runs the described containers in the system test |

## Images beside the six services

| Image | Use |
|-------|-----|
| `svix/svix-server:v1.105.0` | The Svix server, on AWS and in the test |
| `amazon/aws-otel-collector:v0.51.0` | The collector in each task, on AWS and in the test |
| `postgres:16`, `valkey/valkey:8-alpine` | The Svix stores, in the test only |

## AWS services

Amazon ECS with AWS Fargate, ECR, EventBridge, SQS, RDS, ElastiCache, EFS, Route 53, Certificate Manager, Secrets Manager, Systems Manager, CloudWatch, SNS, and X-Ray.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `service-images` | The tests import it | The image build and the list of services |
| The six services | The unit tests import their settings | Each container setting has a reader |
| `tracing` | The unit tests import its settings | The collector config matches `cloudwatch.yaml` |
| `webhook-dispatcher` | The system test imports a test file | The fake event bus, queue, and archive |
