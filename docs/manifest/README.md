# Doc manifests

Each file under `docs/` has one manifest in this folder. The manifest fixes the scope and rules of the doc.
Read the manifest before you edit a doc. `manifest.schema.json` describes each field.
A manifest with `mode: starter` reports breaches as warnings. Rewrite the doc, then remove that key.

## Docs

- `docs/adr/`: one decision record per file.
