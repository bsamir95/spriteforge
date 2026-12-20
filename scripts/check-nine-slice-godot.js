import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { nineSliceGodotFiles } from '../core/nine-slice-godot.js'
import { bitmap, png, set } from '../core/raster.js'

const input = process.argv[2]
const directory = mkdtempSync(join(tmpdir(), 'spriteforge-nine-slice-'))
try {
  let files
  if (input) {
    const path = resolve(input)
    if (statSync(path).isDirectory()) files = new Proxy({}, {
      get: (_, key) => existsSync(join(path, key)) ? readFileSync(join(path, key)) : undefined,
    })
    else files = unzipSync(readFileSync(path), {
      filter: ({ name }) => ['project.godot', 'panel.tscn', 'nine-slice-demo.tscn', 'nine-slice-proof.gd', 'panel.png'].includes(name),
    })
  } else {
    const metadata = { margins: { left: 3, top: 2, right: 5, bottom: 4 },
      source: { width: 12, height: 10 }, target: { width: 37, height: 28 } }
    const texture = bitmap(metadata.source.width, metadata.source.height)
    for (let y = 0; y < texture.h; y++) for (let x = 0; x < texture.w; x++)
      set(texture, x, y, [x * 20, y * 24, (x + y) * 11, 255])
    files = { ...nineSliceGodotFiles(metadata), 'panel.png': png(texture) }
  }
  for (const file of ['project.godot', 'panel.tscn', 'nine-slice-demo.tscn', 'nine-slice-proof.gd', 'panel.png']) {
    assert.ok(files[file], 'Bundle is missing ' + file)
    writeFileSync(join(directory, file), files[file])
  }
  const command = process.env.GODOT || 'godot'
  const args = ['--headless', '--audio-driver', 'Dummy', '--path', directory]
  const options = { encoding: 'utf8', timeout: 45_000, env: { ...process.env, XDG_DATA_HOME: directory, XDG_CACHE_HOME: directory, XDG_CONFIG_HOME: directory } }
  const imported = spawnSync(command, [...args, '--editor', '--import'], options)
  assert.equal(imported.status, 0, imported.error?.message ?? imported.stderr)
  const played = spawnSync(command, [...args, '--', '--verify'], options)
  assert.equal(played.status, 0, played.error?.message ?? played.stdout + played.stderr)
  assert.match(played.stdout, /PASS: native NinePatchRect/)
  assert.doesNotMatch(played.stderr, /SCRIPT ERROR|Parse Error|ERROR:/)
  process.stdout.write(played.stdout)
} finally {
  rmSync(directory, { recursive: true, force: true })
}
