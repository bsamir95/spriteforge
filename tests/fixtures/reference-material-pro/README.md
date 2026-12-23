# Frozen independent material-effectiveness audit

Three original 56×56 native SDK-authored sources F (grindstone), G (hand pump), and independently frozen H (roadside lantern). Their ownership masks are truth, not model output. The 18 manually reviewed training selections come from six prior distinct authored origins; no F/G/H source occurs in training. Training labels are wood, glass, metal and other counterexamples; stone and author-designated ignored pixels are out of scope for the three-class automatic test.

The no-intervention aggregate automatic results over 2,832 supported truth pixels:

| Method | Correct | Wrong | Recall | Precision |
| --- | ---: | ---: | ---: | ---: |
| Legacy region hints | 629 | 117 | 22.2% | 84.3% |
| Whole appearance-v2 proposal | 0 | 0 | 0% | undefined |
| Local-prototypes automatic proposal | 364 | 91 | 12.9% | 80.0% |

Local top16 region descriptor comparison, same candidate regions and v2 training: 408 correct, 48 wrong across F/G/H. This returns partial coverage after whole-v2 abstention, but does not beat legacy. The automatic local proposal labels zero correct wood pixels; on H it assigns 43 same-hue wood pixels to metal. No guarded or stone pixels were assigned. G's 20 ignored pixels were labeled as glass, which is outside frozen scope. Preview/apply on isolated fixtures preserves source and composite byte-for-byte, actual result layers match review bytes, saved guards remain residual, and one Undo removes the duplicate. Whole-v2 abstentions reject apply without state changes.

Separate blind visual model comparison: F initial proposal selected 936 correct and zero wrong, including stone not in the three-class classifier; G selected 566 correct, 195 wrong/out-of-scope, and 48 unknown. F had one analyst/client-authored 2×4 add rectangle, bound to the actual correction packet. Fingerprints of the original response were verified against emitted evidence, then the exact unchanged geometry was rerun on a fresh local packet in a separate QA project. This produced 942 correct and two wrong/out-of-scope pixels, retained protection, exact source and composite, and one Undo. G stayed unchanged. This is not an autonomous recognition result. No human interaction speed was measured.

Reproduce:
- node --test tests/reference-material-independent.test.js tests/reference-material-efficacy.test.js
- node tests/fixtures/reference-material-pro/evaluate.mjs <checkout> <output> legacy|classify-v2|classify-v2-local|proposal-v2|proposal-local material-f material-g material-h
- node tests/fixtures/reference-material-pro/grade-correction.mjs <checkout-with-correction-packet> <output>

Real native contact sheets and measured JSON are in evidence/. Final automatic evaluation on ff266c1, classifier appearance-v2 on 85c883c, prototype scale candidate 14b2d89/44a5085. Correction packet was independently replayed on the integrated core. Unknown and wrong labels are explicitly counted. Negative efficacy evidence is retained; these methods must not be represented as default or semantic recognition quality.
