# aws-hosting: purpose

`aws-hosting` holds the AWS resources of the system as templates (ADR-0061). Its tests prove as much of them as a machine with no AWS account can.

## Responsible for

- The image registry, the network, the load balancer, the event bus, the queue, the Svix stores, and the tasks.
- One stack for each partner, with its receiver, BFF, and site.
- The roles, security groups, and references to secrets.
- A local run of the described containers.
- The alarms, the log metrics, and the dashboard (ADR-0065).
- The event archive (ADR-0069).
- The drills that stop each part under load.
- The secret maker.

## Not responsible for

- The settings, routes, and stop behaviour that each service owns.
- The build of the images. `service-images` does that.
- The deploy. An operator runs it.
