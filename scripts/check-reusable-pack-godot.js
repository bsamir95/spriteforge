import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const [assetDir, screenshotPath, extra] = process.argv.slice(2)
if (!assetDir || extra) {
  console.error('Usage: node scripts/check-reusable-pack-godot.js <unpacked-pack-directory> [viewport.png]')
  process.exit(2)
}
const fixture = new URL('./fixtures/reusable-pack-godot/', import.meta.url)
const project = mkdtempSync(join(tmpdir(), 'spriteforge-reusable-pack-godot-'))
try {
  for (const file of ['project.godot', 'preview.gd']) {
    copyFileSync(new URL(file, fixture), join(project, file))
  }
  const screenshot = screenshotPath && resolve(screenshotPath)
  if (screenshot) mkdirSync(dirname(screenshot), { recursive: true })
  const godot = process.env.GODOT || 'godot'
  const args = ['--audio-driver', 'Dummy', '--log-file', join(project, 'godot.log'), '--path', project, '--script', 'res://preview.gd', '--']
  args.push(resolve(assetDir))
  if (screenshot) args.push(screenshot)
  else args.unshift('--headless')
  const xvfb = screenshot && process.platform === 'linux' && !process.env.DISPLAY
  const run = spawnSync(xvfb ? 'xvfb-run' : godot, xvfb ? ['-a', godot, ...args] : args, {
    env: { ...process.env, XDG_DATA_HOME: project, XDG_CACHE_HOME: project },
    stdio: 'inherit', timeout: 45_000, windowsHide: true,
  })
  if (run.error) {
    const detail = xvfb && run.error.code === 'ENOENT'
      ? 'Viewport capture needs an active DISPLAY or xvfb-run.'
      : run.error.message
    console.error('Godot fixture could not run: ' + detail)
    process.exitCode = 1
  } else {
    process.exitCode = run.status ?? 1
  }
} finally {
  rmSync(project, { recursive: true, force: true })
}
