# Harbor Court in Phaser

This is a standalone compatibility proof, not a project export tab, map
editor, or Green Valley integration. It uses the original SpriteForge
scene, map, atlas, and prop files from a Harbor Court ZIP, with local
Phaser and no internet access needed while playing.

Extract the ZIP, run `node serve.mjs`, and open the local address printed in
the terminal. Use Arrow keys or WASD. The tree sprite depth follows its
foot anchor; only its small trunk collision blocks movement. Terrain is a
real Phaser 4.0.0 tile layer; blockers and player use Arcade physics.
This proof uses Canvas, not WebGL effects. The package tests localhost play,
not opening files directly with file:// or Green Valley integration.

To reproduce the package and Chromium proof from the SpriteForge checkout,
run `node scripts/check-phaser-scene-browser.js <scene.zip> <phaser-package-root> <output-dir>`.
Use `npm pack phaser@4.0.0` and extract it into a temporary folder. The package root
must contain `package.json`, `dist/phaser.min.js` and `LICENSE.md`.
