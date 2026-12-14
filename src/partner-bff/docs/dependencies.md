# partner-bff: dependencies

## Runtime libraries

| Library | Use |
|---------|-----|
| `fastify` 5.12.8 | Serves the routes and sets the CORS header in a hook |

The BFF calls the receiver with the Node `fetch`. It adds no CORS library. It holds no credential in the repo and reads the read token from the environment.

## Components

| Component | Direction | Use |
|-----------|-----------|-----|
| `partner-receiver` | The BFF calls it | `GET /v1/events` and `GET /v1/events/{id}` with `Authorization: Bearer {RECEIVER_READ_TOKEN}` |
| `api-events` | The BFF imports it | `EVENT_TYPES`, for the `eventType` filter and the reply checks |

## External services

None. The BFF talks only to its receiver.
