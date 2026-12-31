# Doc manifests

Each file under `docs/` has one manifest in this folder. The manifest fixes the scope and rules of the doc.
Read the manifest before you edit a doc. `manifest.schema.json` describes each field.
A manifest with `mode: starter` reports breaches as warnings. Rewrite the doc, then remove that key.

## Docs

- `docs/adr/`: one decision record per file.
- `docs/api-index.md`: every public endpoint.
- `docs/architecture-overview.md`: components, communication, and data ownership.
- `docs/aws-guide.md`: the deploy to one AWS account.
- `docs/operations-guide.md`: the alarms of the hosted system, the redrive, and the replay.
- `docs/capacity-guide.md`: the load that the hosted system carries, and what each stop does.
- `docs/component-registry.md`: one row per component.
- `docs/decisions-index.md`: one row per decision record.
- `docs/dependency-graph.md`: call edges between components.
- `docs/mac-run-guide.md`: checks that run only on the Mac.
