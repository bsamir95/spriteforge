# Saffron Courtyard · native terrain variants

Four independent 32×32 alternatives for the existing Pilot 7 desert materials.
The script restores the real editable base tile archive, then adds native
`draw.pixel_runs` layers for a new interior. The two-pixel outer band is left
untouched, including all four corners. No imported third-party pixels,
resampling, rotation, tint remapping, or base renderer modification.

| material | authoring | changed pixels vs canonical |
| --- | --- | ---: |
| sand B | long interrupted wind crease, separate grit clusters | 61 |
| sand C | broken arcs and different interior ripple geometry | 56 |
| flagstone B | staggered irregular slab topology | 315 |
| flagstone C | broken slab and compact stepping-stone topology | 299 |

B-v-C changed pixels: sand 73, flagstone 338. All three existing material
tones are retained: `#E0C293`, `#C3A17B`, `#ECD0A0`.
All four images are completely opaque and identical to canonical source
throughout the two-pixel perimeter, not only opposite-edge pairs.
The original editable material layers remain in each archive.
All four editable archives were restored into independent projects and rendered
byte-exact. Full portable-project reopening is also byte-exact.

```sh
node scripts/fixtures/asset-production/desert-texture-variants.js output/terrain-variants
```

`texture-variant-proof.json`: actual native run operations, PNG SHA-256,
difference counts, border difference counts and restore verification.
`desert-variant-sheet-native.png`: top sand base/B/C, bottom stone base/B/C.
`*-repetition-native.png`: 6×6 direct native tile mosaic, canonical left,
three-material-variant mosaic right. These mosaics illustrate visual variation,
not proof of the autotile map renderer. That is a separate pipeline test.
Variation reduces but cannot eliminate repeated edge rhythm while retaining
exact borders. Larger samples and independent art review remain necessary.
