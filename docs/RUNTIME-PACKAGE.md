# Runtime package and source preview

SpriteForge's locally built npm tarball is an application runtime, not an archive of development or pilot evidence. No tracked Git sample, artwork or proof is removed. The full Git checkout retains those artifacts; the existing release:source command creates its separately scoped source preview with a checked inventory. The npm tarball is not a registry publication or a standalone desktop executable.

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

## Recorded local evidence

The Linux clean-install/Chromium run passed with a real tarball of **5,374,211 compressed bytes**, **8,638,908 unpacked bytes**, **430 entries**, before adding this evidence note. The separately tested transport group passed 4/4, and the concurrent transport/reference/browser-router/scene-brush subset passed 13/13. The browser screenshots below are from the installed tarball, not the source editor:

- [Desktop Quick Start](images/runtime-package/quick-start-desktop.png)
- [Narrow Quick Start](images/runtime-package/quick-start-narrow.png)
- [Azerbaijani light-theme Quick Start](images/runtime-package/quick-start-az.png)

These screenshots are tracked source evidence, not npm runtime content.
