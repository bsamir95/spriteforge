// The bundle contains a reusable module, not a second copy of Phaser.
function dimensions(metadata) {
  const { margins, source, target } = metadata
  const { left, top, right, bottom } = margins
  const values = [left, top, right, bottom, source.width, source.height, target.width, target.height]
  if (!values.every(value => Number.isSafeInteger(value) && value >= 0) ||
    source.width <= left + right || source.height <= top + bottom ||
    target.width <= left + right || target.height <= top + bottom) {
    throw new RangeError('Nine-slice dimensions must leave a nonempty center')
  }
  return { left, top, right, bottom, width:target.width, height:target.height }
}

export function nineSlicePhaserFiles(metadata) {
  const { left, right, top, bottom, width, height } = dimensions(metadata)
  const code = `// SpriteForge panel for Phaser 4.0.0. Phaser NineSlice requires WebGL.
export const panel = Object.freeze(${JSON.stringify({ width, height, left, right, top, bottom })});

export function preloadPanel(scene, key = 'spriteforge-panel', url = new URL('./panel.png', import.meta.url).href) {
  scene.load.image(key, url);
}

export function addPanel(scene, { x = 0, y = 0, width = panel.width, height = panel.height, key = 'spriteforge-panel' } = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width <= panel.left + panel.right || height <= panel.top + panel.bottom) {
    throw new RangeError('Panel size must leave a nonempty center');
  }
  return scene.add.nineslice(x, y, key, undefined, width, height,
    panel.left, panel.right, panel.top, panel.bottom).setOrigin(0);
}
`
  return {
    'phaser-nine-slice.js': code,
    'PHASER-NINE-SLICE.md': `# Phaser 4 NineSlice

Keep \`phaser-nine-slice.js\` beside \`panel.png\` in your project. Import
\`preloadPanel\` and \`addPanel\` from the module. In your scene:

\`\`\`js
preload() { preloadPanel(this); }
create() { addPanel(this, { x: 12, y: 12 }); }
\`\`\`

The panel is positioned by its top-left corner. The default size is
${width} × ${height} px; pass a different width and height to resize it.
Corner dimensions are left ${left}, top ${top}, right ${right}, bottom ${bottom}
pixels. Use Phaser's WebGL renderer (not Canvas). For pixel art enable
\`pixelArt: true\` and keep coordinates on whole pixels. The module and
texture load locally from your game server and do not use a CDN.
`,
  }
}

export function nineSliceCssFiles(metadata) {
  const { left, right, top, bottom, width, height } = dimensions(metadata)
  return {
    'nine-slice.css': `.spriteforge-nine-slice {
  box-sizing: border-box;
  width: ${width}px;
  height: ${height}px;
  border-style: solid;
  border-color: transparent;
  border-width: ${top}px ${right}px ${bottom}px ${left}px;
  border-image-source: url("./panel.png");
  border-image-slice: ${top} ${right} ${bottom} ${left} fill;
  border-image-repeat: stretch;
  image-rendering: pixelated;
}
`,
    'nine-slice.html': `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SpriteForge NineSlice</title>
<link rel="stylesheet" href="./nine-slice.css">
<div class="spriteforge-nine-slice" aria-label="Nine-slice panel preview"></div>
</html>
`,
  }
}
