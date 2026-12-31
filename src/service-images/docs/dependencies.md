# service-images: dependencies

## Build tools

| Tool | Use |
|------|-----|
| `esbuild` 0.28.2 | Bundles each service into one file |
| Docker | Builds and runs the images |
| `gcr.io/distroless/nodejs22-debian12:nonroot`, pinned by digest | The base image, with Node 22 and no shell |

`svix` 2.11.2 is a dev dependency that signs a delivery in a unit test. `esbuild` runs at build time only, and no image holds it.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| The six services | The build reads their files | `src/server.ts`, `openapi.yaml`, and `public/` |
| `api-events` | The build reads its files | The event schemas |
| `end-to-end` | It imports the build | REQ-2504 runs the whole system from the images |
| `aws-hosting` | It imports the build | REQ-2603 runs the images as the templates describe |
