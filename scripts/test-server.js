import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

// Let the OS choose the port and never touch a developer's live studio.
export async function testServer(database = ':memory:', entry = ['server.js']) {
  const child = spawn(process.execPath, entry, {
    env: { ...process.env, PORT: '0', SPRITEFORGE_DB: database },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const lines = createInterface({ input: child.stdout })
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const exited = once(child, 'exit')
    child.kill()
    await exited
  }
  const timer = setTimeout(() => child.kill(), 20000)
  try {
    for await (const line of lines) {
      const url = line.match(/^Spriteforge running at (http:\/\/127\.0\.0\.1:\d+)$/)?.[1]
      if (url) return { url, stop }
    }
    throw Error('Studio exited before reporting its URL')
  } catch (error) {
    await stop()
    throw error
  } finally {
    clearTimeout(timer)
  }
}
