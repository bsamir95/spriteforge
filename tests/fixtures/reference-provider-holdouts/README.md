# Independent vision-provider replay holdouts

Three original native 56×56 sprites drawn with SpriteForge SDK (sewing machine, courtyard fountain, bookbinding press), authored ownership/material masks and guarded details frozen before blind proposals. The independent visual analyst saw source PNGs and actual evidence packets only, never truth or scores. No third-party art. The analyst supplied one complete initial JSON per sprite, then one bounded correction request each. No human strokes/actions were measured.

Actual test uses an OpenAI-compatible **loopback HTTP mock** with fake fixture credentials only. It verifies sent evidence pixels and metadata against local packet/review, then replays recorded blind analyst parts. The actual recorded run kept a persistent isolated DB so correction responses used exact current packet and review fingerprints. Fresh reproducibility test verifies recorded response stamps against frozen historical evidence, compares regenerated packet PNGs byte-for-byte, and substitutes only the synthetic runtime envelope stamps to match the fresh isolated project. Geometry, part names and hints remain unchanged. This does not prove a live API, model availability or response quality.

## Observed results

| Sprite | Initial correct material pixels | Initial wrong | Revised correct | Revised wrong |
|---|---:|---:|---:|---:|
| Sewing machine | 997 | 18 | 1006 | 18 |
| Fountain | 1390 | 38 | 1463 | 75 |
| Book press | 644 | 98 | 651 | 98 |

Over 4608 non-protected material truth pixels, initial→revised correct 3031→3120, wrong 154→191, unknown 1423→1297. Recall 65.78%→67.71% but precision 95.16%→94.23%. The extra fountain region covered 73 correct stone pixels and wrongly relabeled 37 brass spout pixels as stone. The book press pressure plate includes metal pixels labeled wood, and cover/handle hints remain unknown. Semantic component coverage is measured separately; screw and handle are graded as a union because the pre-frozen authored owner combines them.

All 3 initial and 3 revised loopback requests returned locally valid review images. Three isolated explicit local applies reproduce the exact composite, retain guarded pixels and source bytes, match the preview's native isolated part bytes, and allow one Undo. No provider call applies anything. Negative transport tests reject malformed material labels, wrong response fingerprint, wrong stale packet/review stamps and destination, local overlap (478 pixels), and response discard after an intervening local revision. Four actual negative-case mock calls; preflight failures send none.

This verifies workflow safety and exact local masks, **not** a live provider or autonomous semantic acceptance. Visual quality and material label accuracy remain subject to review.

## Reproduce

    node --test tests/reference-provider-blind-e2e.test.js

Source and truth are alongside recorded proposals and material/component mapping. The actual historical source/correction PNGs, metadata, review snapshots, transport outcomes and score JSON are in recorded-evidence/. The manifest hashes the frozen artifacts. Runtime test creates a new temporary SQLite DB and a local HTTP server, uses no credentials or external network service, and removes its temporary files.

Recorded original core workflow a4a02ce + adapter dc05f50; integrated revision delta core d4f0813 re-ran all 4 targeted tests successfully, preserving exact scores.
