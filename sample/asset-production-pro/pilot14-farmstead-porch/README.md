# Pilot14 — optional native timber porch

A bounded alternative to the existing long Ashcroft farmhouse, not a replacement. Three original, editable SDK-drawn pieces create a shallow timber-supported roof, piers and a stone landing. The earlier source modules and finished variants remain unchanged. The span uses the same three 32-pixel repeat tracks and 23 retained layers, without scaling. The porch is still within the 176×128 native canvas; no external image, AI raster or reference pixels were used.

- Native A/B: `porch-native-ab.png`; nearest-neighbor detail: `porch-3x-ab.png`; left original, right optional porch.
- Editable assembled asset: `farmstead-porch.sfasset.zip`, plus the three separate archives.
- Replayable project: `farmstead-porch.spriteforge`; exact input recipe, authored threshold and engine footprints: `porch-proof.json`.
- Reproduce: `node scripts/fixtures/asset-production/mature-farmstead-porch.js` (uses the previously saved Pilot14 native modular project).

Verified independently composited RGBA equality, one atomic span revision, preview/apply parity, Undo/Redo, standalone editable archive restore, portable reopen, locked native palette and old asset hash preservation. New pivot [88,122], threshold [81,122]. Original wall collision retained; the optional porch posts do not add per-column collision/actor occlusion. This is a static exterior asset, not interior gameplay. Independent isolated art QA: 8.1/10 versus original 7.9; gameplay-scale scene evaluation separate, not a claim of professional release quality.
