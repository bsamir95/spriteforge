import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { tilesetGodotProjectFiles } from '../core/tileset-godot-project.js'

const [input, screenshotPath, extra] = process.argv.slice(2)
if (!input || extra) {
  console.error('Usage: node scripts/check-tileset-godot.js <pack.zip|unpacked-directory> [viewport.png]')
  process.exit(2)
}
const project = mkdtempSync(join(tmpdir(), 'spriteforge-tileset-godot-'))
try {
  const path = resolve(input)
  const unpacked = statSync(path).isDirectory()
  const zip = unpacked ? null : unzipSync(readFileSync(path), {
    filter: ({ name }) => ['atlas.png', 'tileset.json', 'map.json', 'preview.png', 'project.godot', 'tileset-main.tscn', 'tileset-main.gd'].includes(name),
  })
  function get(name) {
    return unpacked ? existsSync(join(path, name)) && readFileSync(join(path, name)) : zip[name]
  }
  const names = ['atlas.png', 'tileset.json', 'map.json', 'preview.png']
  for (const name of names) {
    const bytes = get(name)
    if (!bytes?.length) throw new Error('Tileset bundle missing ' + name)
    writeFileSync(join(project, name), bytes)
  }
  const adapters = Object.entries(tilesetGodotProjectFiles()).map(([name, source]) => ({ name, source, packaged: get(name) }))
  if (adapters.some(({ packaged }) => packaged) && adapters.some(({ packaged }) => !packaged)) {
    throw new Error('Incomplete Godot project in tileset bundle')
  }
  for (const { name, source, packaged } of adapters) {
    if (packaged && Buffer.compare(Buffer.from(source), Buffer.from(packaged)) !== 0) throw new Error('Unexpected Godot adapter in bundle: ' + name)
    writeFileSync(join(project, name), packaged || source)
  }
  const screenshot = screenshotPath && resolve(screenshotPath)
  if (screenshot) mkdirSync(dirname(screenshot), { recursive: true })
  const godot = process.env.GODOT || 'godot'
  const args = ['--audio-driver', 'Dummy', '--path', project, '--log-file', join(project, 'godot.log'), '--']
  if (screenshot) args.push('--screenshot', screenshot)
  else {
    args.unshift('--headless')
    args.push('--verify')
  }
  const wrap = screenshot && process.platform === 'linux' && !process.env.DISPLAY
  const run = spawnSync(wrap ? 'xvfb-run' : godot, wrap ? ['-a', godot, ...args] : args, {
    env: { ...process.env, XDG_DATA_HOME: project, XDG_CACHE_HOME: project },
    stdio: 'inherit', timeout: 45_000, windowsHide: true,
  })
  if (run.error) {
    console.error(wrap && run.error.code === 'ENOENT' ? 'A display or xvfb-run is required.' : run.error.message)
    process.exitCode = 1
  } else process.exitCode = run.status ?? 1
} finally {
  rmSync(project, { recursive: true, force: true })
}
