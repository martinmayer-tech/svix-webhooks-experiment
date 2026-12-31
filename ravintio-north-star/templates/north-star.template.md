---
title: "North Star"
status: "active"
speed: "fast"
---
# North Star

> The human writes this file. A few loose lines are enough. The agent plans, builds, and merges features towards it without a human gate. The agent stops only for a real risk or a north-star conflict.

## Goal

{{What the product should do at the end, in a few sentences.}}

## Next goals

{{One bullet per goal, in order. The loop starts each one when the goal before it ends. Write "None." if there are none.}}

## Limits

{{What the agent must not do: a stack to avoid, a cost cap, data that stays out, an area it must not touch. Write "None" if there are none.}}

## Quality bar

{{What "done" means for each feature: tests, docs, accessibility, performance. Write "Pack defaults" to keep the pack standards.}}

## Status

`status` in the front matter takes `active` or `achieved`. The agent sets `achieved` when the roadmap holds no planned feature. Set it back to `active`, and extend the goal, to restart the loop.

`speed` takes `standard` or `fast`. A missing or unknown value counts as `standard`.
