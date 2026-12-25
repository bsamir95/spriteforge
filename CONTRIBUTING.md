# Contributing to Spriteforge

Use Node.js 24 and run `npm ci` from the repository root. Keep optional native dependencies enabled so npm can install the renderer for your platform. The complete development suite below requires the full Git checkout; the extracted source preview has a separate, smaller `npm run test:source` suite.

## Run checks

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The browser check starts disposable local servers on available ports. It uses in-memory projects and writes screenshots to `output/playwright/`. To use an installed Microsoft Edge browser, set `SPRITEFORGE_BROWSER` to `msedge` before running the browser check. Tests do not require API credentials.

- For generator changes, compare `npm run gallery` output and add a regression test for the relevant recipe, revision and seed.
- Run `node scripts/readme-showcase.js` to rebuild the README walk animation, its sprite sheet and the environment using an in-memory project.
- Run `node scripts/readme-characters.js` to rebuild the four-view character template illustration.
- Run `node scripts/readme-animation-gallery.js` to rebuild the character wardrobe and 37 README animation previews from an in-memory project.
- For editor changes, check the normal and narrow layouts in English, Azerbaijani and Russian. Add translations to `public/locales.js` and keep API parameters and user content unchanged.
- For engine changes, cover validation, history and the relevant CLI, REST or MCP behavior. Use temporary databases for tests.

Include the OS, Node version, browser, steps and expected result in issue reports. Use a small reproduction and remove credentials, private project names and artwork you cannot share.

## Prepare a release

1. Update the package version and lockfile together. Check that the install example in the README matches the package name.
2. Run the checks above, review `npm audit` and inspect `npm pack --dry-run`.
3. Run `npm run release:source` to generate the curated source ZIP and SHA-256 file in `output/release/`. This is not the full Git checkout: it includes runnable code, lockfile, docs/screenshots, tests and selected, explicitly named native input fixtures. Historical project archives and research datasets are not included; documentation links to those reference the full checkout. `SOURCE-FILES.json` records the `curated-source-preview` profile and supported test list. Run `node scripts/check-release-source.js` to install from a clean extraction, run `npm run test:source`, verify real exports and deterministic repacking. Run **`npm test` only in the full Git checkout** for complete regression; the extracted source preview rejects that command rather than silently skipping historical fixtures. See [Runtime package and source preview](docs/RUNTIME-PACKAGE.md).
4. Use `npm pack` for a local SDK and CLI package. The package is marked private to prevent accidental registry publication.

For GitHub, commit the project files including dotfiles and the lockfile. Review `git status --short` and the staged file list before pushing. Keep databases, provider settings, generated output and dependencies out of commits.

### README gallery: native outputs only

The English and Azerbaijani READMEs share the files in `docs/images/native`. Inventory and character images come from the local renderer; the market and bell come from an editable Spriteforge project. Board labels and layouts are presentation only.

From a source checkout with dependencies installed, run:

```sh
python sample/caspian-quay/market.py output/readme-market
node scripts/build-caspian-market.js output/readme-market --tackle=rack
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-blank-to-atlas-browser.js output/readme-market/caspian-market.spriteforge output/atlas-mouse-canvas --click-draw
node scripts/readme-native-gallery.js
```

The market input renderer requires Python with Pillow, and the third command uses Chromium to draw the bell via the vector tool and save the editable scene. Pass an alternative output folder and editable market project as the first and second arguments to the gallery script if needed. The character clips in the README loop for display; they do not change the source clip's loop metadata.
