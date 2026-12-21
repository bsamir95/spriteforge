# Portable Style Profile acceptance

Run from the SpriteForge repository root:

```sh
npm ci
node scripts/check-style-profile-acceptance.js ./style-profile-proof
```

The script uses a temporary isolated SQLite database, a local HTTP server on an available port, a real compact/lean MCP subprocess, the CLI, and the JS SDK. Passing an output directory saves the portable profile, hand-authored source PNG, source and restored-project output PNGs, the concrete Item Kit recipe and asset contract, RGBA/PNG hashes, and rejection results. It does not save a live database into the proof.

## What is verified

- Create two empty projects. Apply the explicit profile in the first, export its JSON, review and apply that exact JSON to the second. The second project has no assets before or after profile import and re-exports identical profile bytes.
- Generate one native lantern with the front orthographic Item Kit camera, 32 logical pixels at a 2× physical grid (64×64), locked palette, and project upper-right light. Explicit right lighting matches; left lighting differs on this fixture. Replay the resolved concrete recipe and verify the saved camera, 2× aligned grid, and pixel-space pivot `(32,50)`.
- Restore the same static source fixture as an editable package in project two, with selection and named protection. Run material finish with project lighting, material ramp using saved wood slots 1/3/4 with explicit source swatches, and a 2 px project contour. In both projects, each native preview matches its saved result byte for byte. Material finish and ramp preserve the protected pixel, and all operations leave the original raster and profile unchanged.
- SDK, CLI, REST and compact MCP return equivalent results and exact native image bytes for all eight cases. The ordinary API response uses base64; compact MCP returns native image blocks. Named save operations are also exercised through SDK, REST and compact MCP across the two projects.
- Four explicit invalid settings/combinations, one invalid profile, one stale profile apply and eight stale save attempts are rejected.

## Expected raw RGBA hashes

| Fixture | Canvas | SHA-256 in both projects |
| --- | --- | --- |
| Item Kit lantern | 64×64 | `3dc815082813c6a9a4b88bbb0cc70270bb34b595ce932676ce2fbb4a51ca4ee2` |
| Material Finish | 24×24 | `7336ab5d9c21542508dd88eeb24d21c2986ad50aee44b896a6b6d5fda742ca93` |
| Material Ramp | 24×24 | `49ffee282bdc6a25ab290389c99855d2b59a30747798293853c8ea8d62a4124c` |
| Project contour | 24×24 | `920a19f34ea6cc80b801c667039c4d75111a451c9a30d9cc23a4af58219c0857` |

This is a deterministic functional acceptance check, not a quality benchmark or automatic object-recognition test. It does not rotate imported raster perspective, apply the profile to tools that do not consume it, or check browser discoverability. Contour parity here is for a small one-layer raster at native preview resolution; boards above the pixel-effect preview cap are downscaled for review. Contour applies the submitted effect and target under a project-version guard; it does not use a separate effect fingerprint.
