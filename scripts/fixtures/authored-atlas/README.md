# Rust clay and moss grass authored atlas

`node scripts/fixtures/authored-atlas/make-fixture.js [destination.png]` writes
the original 256×224 fixture. It uses the project's Blob47 ordering and
edge validator, not a project tile-art generator. All slots are zero-based.

- Slots 0–46: canonical 32×32 Blob47 masks.
- Slot 48: independently painted opaque, identically wrapping moss grass.
- Slot 49: rust-stone inlay variant of mask 127 (canonical slot 33);
  pixel-identical outer boundaries, with different interior artwork.
- Slots 47 and 50–55: transparent padding.

The script asserts exact compatible neighbor boundaries and the wrapping
background before writing the PNG.
