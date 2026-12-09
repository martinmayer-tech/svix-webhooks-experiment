# api-events: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `ajv` 8.20.0 | Compiles the JSON Schema draft 2020-12 files and validates events |
| `ajv-formats` 3.0.1 | The `uuid` and `date-time` formats |

## Components

`api-events` calls no other component. `core-api` imports it. Components from later roadmap rows can import it for the schemas and types.

## Contract sources

The resource shapes mirror `components/schemas` in `src/core-api/openapi.yaml`. The library does not import `core-api`.
