# Build report - 0000070-aws-infrastructure

## Parallelism

- One fresh reviewer read the templates while the agent wrote the docs. One fresh agent edited the docs during the clean clone.
- The implementation units ran one after another, because each one reads the output of the last.

## Self-corrections

- A stand-in read its certificate from the wrong folder. This was avoidable.
- The balancer stand-in waited for an absent task. A real balancer answers 503 at once, and now it does too.
- The test containers left volumes behind, because the images now declare one.
- The agent misread a Svix log line as constant noise. It appears only while Svix sends.

## Improvement suggestions

- P1: for a hosted feature, ask what a new AWS account on the free plan refuses.
- P2: run the commands of a guide in a test from the start. The test found the fault that a later edit made.

## Stops and rework

Stops: none. The build log holds one rework line, for REQ-2602 and REQ-2604: the review found seven points in the templates and the guide.

## Inherited failures

Inherited failures: none.
