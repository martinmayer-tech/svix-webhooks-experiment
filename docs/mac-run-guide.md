# Mac run guide

> This doc lists the checks that the cloud session can't run. Run each one on the Mac.

## Before you start

1. Install Node 22 and npm 10.
2. Run `npm ci` at the repo root.

## Checks

| Check | Command | Reason | Component |
|-------|---------|--------|-----------|
| Full suite on macOS | `npm run lint && npm run typecheck && npm test && npm run test:system` | CI and the cloud session run Linux only | all |
