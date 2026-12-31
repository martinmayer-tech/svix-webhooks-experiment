# aws-hosting: quirks

## A deploy stops the old task first

Two tasks of `core-api` would each keep their own products, and two portals would each keep their own locks. So a deploy allows no overlap, and its service stops for a short time. The queue, the outbox, and Svix keep the events.

## `core-api` forgets its records on a deploy

Products, categories, customers, and orders stay in memory (ADR-0004). Each new task of `core-api` starts with none. The outbox and all Svix data stay.

## The outbox guard covers one task

The guard socket sits on the task volume, because no AWS document says that Amazon EFS takes one (ADR-0062). The deploy rule keeps a second task away. AWS documents disagree on whether the next task can start while the last one still stops, so `core-api` gets 15 s to stop.

## A changed secret needs a new task

Amazon ECS reads a secret when a task starts. After a change, start a new deployment of the service.

## The queue tries an event 20 times

The local guides use 5. A restart of the hosted database takes minutes, and 20 tries last about 10 minutes.

## The collector drops health checks

The balancer calls `/health` every 10 s, and Amazon ECS calls it every 30 s. A filter in the collector config drops those traces, because AWS bills each one.

## A log message is a contract

The log filters match fixed messages of `core-api`, the dispatcher, and `tracing`. To change such a message, change its filter in `system.yaml` too. `tests/unit/test-req-2702-alarms.test.ts` fails otherwise.

## The dashboard covers the system stack only

A partner stack adds one alarm and no graph. The balancer graphs count the calls of every partner.

## The system template is close to a limit

CloudFormation takes a template of up to 51,200 bytes without a bucket. `system.yaml` has under 200 bytes left, and a unit test checks it. The next large addition needs a second template or a bucket.

## The local run differs from AWS

The system test changes these settings, and `CHANGES` in `tests/system/fargate.ts` lists them:

- The clients trust the certificate of the stand-ins.
- The AWS clients get made-up keys. On AWS, the task role gives them.
- Svix and the portal may call private addresses, because the stand-ins have no public ones.
- Svix retries after 5, 15, 15, and 15 s.

The test proves nothing about these parts of AWS:

- Roles, security groups, routes, and DNS.
- CloudFormation itself, and the order in which it creates things.
- The metrics that AWS makes, and the email.
- The health checks of the balancer, and the return to the last version after a bad deploy.
- Amazon EFS. A Docker volume takes its place.
- The CPU and memory limits of a task.

## The system test runs on Linux only

It calls each container at its own address. Docker Desktop on a Mac does not allow that, so the test skips there.
