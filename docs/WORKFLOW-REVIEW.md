# Reviewed workflow batches

`workflow.preview({ steps })` runs in a rolled-back transaction. It returns one
PNG (the final surviving asset), compact technical QA for each surviving asset
staged or revised by the steps, and an aggregate `validation.status`. The preview IDs
are temporary. `outputs` contains each reviewed asset's status, up to two
errors and warnings, and the full counts. It does not approve art.

Default scope is `tracked-outputs`: it includes reported asset IDs, new assets, and assets whose version changed. Global project/settings effects and unchanged assets are not reviewed.

If some results are deliberately drafts, pass
`importantAliases: ["tree", "sign"]` for the steps whose surviving outputs matter
(each step sets its `as` name). An alias covers every asset reported by that
step. An unknown alias or one whose output was deleted is an error. The response
states the review scope and the number of unreviewed outputs; an excluded draft
does not count as passed. Review is limited to 32 assets and 48 million frame
pixels before QA. The final PNG can differ from the set of reviewed outputs.

If important QA did not fail, preview returns `reviewToken`; pass the same
steps and optional important aliases, the response's version as
`expectedVersion`, and the token to `workflow.batch`. This binds the review to
the same plan and project version. JSON object key order does not matter; step
and argument array order matters. The token identifies the plan; it isn't
authorization or proof of human visual approval. The server reruns the plan
and checks important QA inside one transaction. A stale or changed request
fails before writes; a failing important output rolls the whole transaction
back. Warnings allow commit; review them visually. A valid batch creates a
single Undo revision.

Legacy `workflow.batch({ steps })` remains an atomic, unreviewed edit path.
With only `review: true` it reports per-output QA but does not use QA as a
commit gate. Kit Edit uses its own existing review contract.
