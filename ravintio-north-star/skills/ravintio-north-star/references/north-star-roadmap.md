# North-star reference: write the roadmap

> Read this file when `plan/roadmap.md` does not exist. The `ravintio-north-star` `SKILL.md` points here from its Pack Index.

### Step 2: Write the roadmap

Skip this step if `plan/roadmap.md` exists.

1. Split the goal into features that each ship one visible outcome. Prefer thin vertical slices. Put the walking skeleton first.
   - <!-- rule: ns-bundle-rows --> Group them into bundles, one per row. A bundle holds about four features, or up to ten small fixes. Name each feature in the Outcome cell.
   - Give a row to one feature alone only when later features need it merged first.
2. Reserve one feature id per row with `node ravintio-north-star/scripts/reserve-id.mjs {count} --commit`.
3. Write `plan/roadmap.md` from the template. Every row starts `planned`.
4. Record the split in an ADR with `Decided by: agent` and the other splits you weighed.
5. Commit the roadmap on its own.
