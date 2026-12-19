import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { sceneGodotProjectFiles } from '../core/scene-godot-project.js'

const [input, screenshotPath, extra] = process.argv.slice(2)
if (!input || extra) {
  console.error('Usage: node scripts/check-scene-godot.js <pack.zip|unpacked-directory> [viewport.png]')
  process.exit(2)
}
const project = mkdtempSync(join(tmpdir(), 'spriteforge-scene-godot-'))
try {
  const path = resolve(input)
  const unpacked = statSync(path).isDirectory()
  const templates = Object.entries(sceneGodotProjectFiles())
  const png = /^prop-[a-z0-9-]+[.]png$/i
  const names = new Set(['terrain.png', 'scene.json', ...templates.map(([name]) => name)])
  const zip = unpacked ? null : unzipSync(readFileSync(path), { filter: ({ name }) => names.has(name) || png.test(name) })
  const get = (name) => unpacked ? existsSync(join(path, name)) && readFileSync(join(path, name)) : zip[name]
  const manifest = get('scene.json')
  if (!manifest) throw new Error('Scene bundle missing scene.json')
  const { props } = JSON.parse(Buffer.from(manifest))
  if (props != null && !Array.isArray(props)) throw new Error('Invalid props list')
  for (const name of new Set(['terrain.png', 'scene.json', ...(props || []).map(({ image }) => {
    if (typeof image !== 'string' || !png.test(image)) throw new Error('Invalid prop filename')
    return image
  })])) {
    const bytes = get(name)
    if (!bytes?.length) throw new Error('Scene bundle missing ' + name)
    writeFileSync(join(project, name), bytes)
  }
  for (const [name, source] of templates) {
    const original = get(name)
    if (original && !Buffer.from(source).equals(Buffer.from(original))) throw new Error('Unexpected Godot scene adapter: ' + name)
    writeFileSync(join(project, name), original || source)
  }
  const screenshot = screenshotPath && resolve(screenshotPath)
  if (screenshot) mkdirSync(dirname(screenshot), { recursive: true })
  const godot = process.env.GODOT || 'godot'
  const args = ['--audio-driver', 'Dummy', '--path', project, '--log-file', join(project, 'godot.log'), '--', '--verify']
  if (screenshot) args.push(screenshot)
  else args.unshift('--headless')
  const wrap = screenshot && process.platform === 'linux' && !process.env.DISPLAY
  const run = spawnSync(wrap ? 'xvfb-run' : godot, wrap ? ['-a', godot, ...args] : args, {
    env: { ...process.env, XDG_DATA_HOME: project, XDG_CACHE_HOME: project },
    stdio: 'inherit', timeout: 60_000, windowsHide: true,
  })
  if (run.error) {
    console.error(wrap && run.error.code === 'ENOENT' ? 'A display or xvfb-run is required.' : run.error.message)
    process.exitCode = 1
  } else process.exitCode = run.status ?? 1
} finally {
  rmSync(project, { recursive: true, force: true })
}
