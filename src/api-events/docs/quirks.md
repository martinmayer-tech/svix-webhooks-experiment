# api-events: quirks

## Types and schemas are two sources

The TypeScript types in `src/types.ts` and the JSON Schemas in `schemas/` describe the same shapes. Nothing generates one from the other. A shape change needs both edits. The unit tests check samples against the schemas, so a mismatch fails a test.

## Avoid-list exception: `ajv`

The TypeScript library standard puts direct use of `ajv` on its avoid list. The library follows the exception that `core-api` records in `src/core-api/docs/quirks.md` (ADR-0006).

- **Library and version:** `ajv` 8.20.0 with `ajv-formats` 3.0.1.
- **Why no alternative exists:** the schemas are JSON Schema documents that other components read. `zod` doesn't validate a JSON Schema document.
- **What triggers a re-evaluation:** a consumer that needs a schema form other than JSON Schema.

## Strict schema mode

The validator compiles with `strict: true`. A schema with an unknown keyword fails on first use, not at import.

## The uuid format takes plain ids only

`ajv-formats` 3.0.1 also accepts a `urn:uuid:` prefix. The stores compare plain ids, so `src/validator.ts` registers its own `uuid` format after `addFormats` (ADR-0043). `core-api` holds the same pattern, so a change needs both edits.

The dispatcher and the receiver both call `validateEvent`. The dispatcher refuses an event with a prefixed id as invalid (ADR-0068), and the receiver answers 400. `core-api` never makes such an event.
