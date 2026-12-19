# Play this SpriteForge scene locally

1. Extract the entire ZIP into a folder.
2. Open a terminal in that folder and run `node serve.mjs` (Node.js 18+).
3. Open the localhost address printed in the terminal. Walk using Arrow keys or WASD.

This package includes pinned Phaser 4.0.0 and its MIT license. No npm install,
CDN, public server, or internet connection is needed to play. Opening
`index.html` directly as a file will not load the manifest in most browsers.

The preview draws an actual Phaser TilemapLayer using the exported atlas and
map, with Arcade physics for movement, collision and world bounds. The player
is a small built-in marker, not an additional exported character. This is a
Canvas scene, not an editor or an integration with another game project.
