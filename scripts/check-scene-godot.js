import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { sceneGodotProjectFiles } from '../core/scene-godot-project.js'
import { godotEditableFilenames, tilesetGodotProjectFiles } from '../core/tileset-godot-project.js'
import { verifyNativeSceneEdit } from './verify-native-scene-edit.js'

const [input, screenshotPath, extra] = process.argv.slice(2)
if (!input || extra) {
  console.error('Usage: node scripts/check-scene-godot.js <pack.zip|unpacked-directory> [viewport.png]')
  process.exit(2)
}
const project = mkdtempSync(join(tmpdir(), 'spriteforge-scene-godot-'))
try {
  const path = resolve(input)
  const unpacked = statSync(path).isDirectory()
  const png = /^prop-[a-z0-9-]+[.]png$/i
  const playerPng = /^player-[0-9]+[.]png$/
  const playerWav = /^player-[0-9]+[.]wav$/
  const names = new Set(['terrain.png', 'scene.json', 'atlas.png', 'tileset.json', 'map.json', ...godotEditableFilenames,
    ...Object.keys(sceneGodotProjectFiles())])
  const zip = unpacked ? null : unzipSync(readFileSync(path), { filter: ({ name }) => names.has(name) || png.test(name) || playerPng.test(name) || playerWav.test(name) })
  const get = (name) => unpacked ? existsSync(join(path, name)) && readFileSync(join(path, name)) : zip[name]
  const manifest = get('scene.json')
  if (!manifest) throw new Error('Scene bundle missing scene.json')
  const { props, terrainMode, player } = JSON.parse(Buffer.from(manifest))
  const nativeTerrain = terrainMode === 'tilemap'
  const templates = Object.entries(sceneGodotProjectFiles({ nativeTerrain, animatedPlayer: !!player, explicitPropAnchors: props?.some(prop=>prop.anchor), multiPropFootprints:props?.some(prop=>prop.collisionFootprints) }))
  if (nativeTerrain) {
    const tileset = JSON.parse(Buffer.from(get('tileset.json')))
    const map = JSON.parse(Buffer.from(get('map.json')))
    const expected = tilesetGodotProjectFiles(tileset, map)
    for (const name of godotEditableFilenames) {
      const bytes = get(name)
      if (!bytes || !Buffer.from(expected[name]).equals(Buffer.from(bytes))) throw new Error('Unexpected native scene terrain resource: ' + name)
      writeFileSync(join(project, name), bytes)
    }
    for (const name of ['atlas.png', 'tileset.json', 'map.json']) {
      const bytes = get(name)
      if (!bytes?.length) throw new Error('Native scene bundle missing ' + name)
      writeFileSync(join(project, name), bytes)
    }
  }
  if (props != null && !Array.isArray(props)) throw new Error('Invalid props list')
  const playerClips = player ? [player.clips, ...Object.values(player.views ?? {})] : []
  const playerNames = playerClips.flatMap(clips => ['idle','walk','dig','mine'].flatMap(tag => (clips[tag] ?? []).flatMap(({image,sound}) => {
    if (!playerPng.test(image)) throw new Error('Invalid player frame file')
    if (sound !== undefined && !playerWav.test(sound)) throw new Error('Invalid player WAV file')
    return sound === undefined ? [image] : [image,sound]
  })))
  for (const name of new Set(['terrain.png', 'scene.json', ...playerNames, ...(props || []).map(({ image }) => {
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
  const env = { ...process.env, XDG_DATA_HOME: project, XDG_CACHE_HOME: project, XDG_CONFIG_HOME: project }
  const baseArgs = ['--audio-driver', 'Dummy', '--path', project, '--log-file', join(project, 'godot.log')]
  // Some maps (e.g. a coastal dock) intentionally block every background cell.
  // They can verify runtime without attempting the separate dry-terrain edit fixture.
  if (nativeTerrain) {
    if (process.env.SPRITEFORGE_SCENE_RUNTIME_ONLY !== '1') verifyNativeSceneEdit({ godot, baseArgs, project, env })
    else {
      const imported = spawnSync(godot, ['--headless', '--editor', ...baseArgs, '--import'], {env, encoding: 'utf8', timeout: 60000})
      if (imported.status !== 0 || imported.error)
        throw Error('Godot editor import failed: ' + (imported.error?.message ?? imported.stderr))
    }
  }
  const args = [...baseArgs, '--', '--verify']
  if (screenshot) args.push(screenshot)
  else args.unshift('--headless')
  const wrap = screenshot && process.platform === 'linux' && !process.env.DISPLAY
  const run = spawnSync(wrap ? 'xvfb-run' : godot, wrap ? ['-a', godot, ...args] : args, {
    env,
    stdio: 'inherit', timeout: 60_000, windowsHide: true,
  })
  if (run.error) {
    console.error(wrap && run.error.code === 'ENOENT' ? 'A display or xvfb-run is required.' : run.error.message)
    process.exitCode = 1
  } else process.exitCode = run.status ?? 1
} finally {
  rmSync(project, { recursive: true, force: true })
}
