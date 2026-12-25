# Runtime package and source preview

SpriteForge's locally built npm tarball is an application runtime, not an archive of development or pilot evidence. No tracked Git sample, artwork or proof is removed. The full Git checkout retains those artifacts; the `release:source` command creates its separately scoped, curated source preview with a checked inventory. The npm tarball is not a registry publication or a standalone desktop executable.

The runtime packages the core/ and public/ trees, entry points (server.js, cli.js, mcp.js, sdk.js, sdk.d.ts), text documentation/licenses, the curated native README screenshots and the two original raster inputs sample/cottage.png and sample/woodland.png plus PROMPTS.md. core/content.js needs those two PNGs to initialize the Woodland Tales project. Do not remove them. Generated pilot directories, research screenshots, editable fixture archives and engine-test ZIPs are not runtime dependencies. The small docs/images/native PNG/GIF gallery is explicitly packaged so both README image links work in a clean installation; the package checker verifies every relative image link.

At the release-integrity baseline (78cd075), npm pack --dry-run --json reported:

| Package | Compressed bytes | Unpacked bytes | Files |
|---|---:|---:|---:|
| Previous entire sample/docs trees | 106,993,062 | 908,972,852 | 5,629 |
| Runtime allowlist (before this documentation update) | 5,372,871 | 8,635,889 | 429 |

The Linux CI check constructs a real tarball and enforces an 8 MiB compressed / 16 MiB unpacked budget, the exact runtime sample allowlist, required entry points, and absence of test/archive directories. The browser job also installs that tarball into an empty temporary consumer, runs actual installed CLI, SDK imports, compact lean MCP, shared SQLite/HTTP image parity, Godot/Phaser ZIP generation and the interactive Quick Start in Chromium. This local installation does not use the checkout's node_modules for SpriteForge or install its dev dependencies. Runtime dependencies remain separately installed by npm; the tarball weight does not represent total installed dependency size.

From a source checkout, run:

```sh
npm ci
node scripts/check-runtime-package.js
node scripts/check-runtime-package.js --install
# Requires Playwright Chromium:
node scripts/check-runtime-package.js --install --browser
```

For an existing custom Chromium binary, set SPRITEFORGE_CHROMIUM to its path. The last test writes real Quick Start screenshots into output/playwright/runtime-package/.

The transport test uses bounded CLI/server/MCP startup and per-request timers, explicit phase timing diagnostics, and awaited child/pipe teardown before removing temporary SQLite files. It does not retry or skip failed assertions. Linux local proof and CI verification are separate from platform claims; the macOS matrix must remain enabled and is unverified until an actual runner completes it.

## Curated source preview — not the full Git checkout

The source preview includes the application source, lockfile, documentation, screenshots and supporting code. `sample/` is **not** recursively copied: the native runtime inputs (`cottage.png`, `woodland.png`, `PROMPTS.md`) and four original, previously frozen portable character fixtures plus their JSON proofs, together with the existing README reference-scene attribution metadata (no external rasters), are explicitly named in `scripts/source-preview-policy.js`. The larger historical editable projects, research corpora and unrelated sample archives remain in Git. References in documentation to those files are for the complete checkout. No runtime npm allowlist is changed by this decision.

The inventory records `profile: "curated-source-preview"`, `fullRegression: false` and the exact bundled test files. The builder refuses missing/untracked inputs, symlinks, unsafe inventory paths and archives over 96 MiB uncompressed or 32 MiB compressed. No wildcard for sample archives, project files or research payloads is permitted.

- Full checkout: `npm ci && npm test` runs the complete engine suite (the optional Python/browser acceptance commands still have their own requirements).
- Extracted source preview: `npm ci && npm run test:source` runs the named fixture-backed subset, including actual portable rigs. `npm test` exits with a scope explanation: it does not substitute the reduced suite or claim that omitted tests passed.
- From the checkout: `npm run release:source && node scripts/check-release-source.js` verifies the exact archive hash/manifest, installs dependencies in a clean extraction, checks the full-suite refusal and the bundled tests, exercises actual compact-MCP Godot/Phaser scene export and HTTP serving, and verifies byte-identical repacking. The archive export check is not fresh execution inside Godot/Phaser editors.

## Recorded local evidence

The Linux clean-install/Chromium run passed with a real tarball of **5,374,211 compressed bytes**, **8,638,908 unpacked bytes**, **430 entries**, before adding this evidence note. The separately tested transport group passed 4/4, and the concurrent transport/reference/browser-router/scene-brush subset passed 13/13. The browser screenshots below are from the installed tarball, not the source editor:

- [Desktop Quick Start](images/runtime-package/quick-start-desktop.png)
- [Narrow Quick Start](images/runtime-package/quick-start-narrow.png)
- [Azerbaijani light-theme Quick Start](images/runtime-package/quick-start-az.png)

These screenshots are tracked source evidence, not npm runtime content.
