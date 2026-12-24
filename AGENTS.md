# SpriteForge development continuity

Before changing code or producing assets, read [docs/DEVELOPMENT-STATE.az.md](docs/DEVELOPMENT-STATE.az.md). Check the named existing branches, actual source, and tests before implementing. Do not rebuild a working feature merely because its branch was parked. Preserve existing behavior, source assets, and user-rejected visual decisions. Review native 1× outputs separately from technical tests.

At the end of every stable milestone, update the development-state document with the verified commit, branch, test results, visual evidence, rejected candidates, unresolved limitations, and next step. Use a separate branch; do not merge into main or publish releases without explicit owner approval. Do not store credentials or private user information in project files.

For character artwork, animation authoring, or related QA, first read [the character proportion and motion standard](docs/character-proportion-spec.md). Keep the authored phase, native scale, rig/cels and ground anchor separate from decorative layers. Do not apply a single humanoid width rule to unrelated body shapes or mistake visible-world contact for a fixed local sprite Y coordinate. Inspect actual native renders and runtime movement before claiming artistic acceptance.
