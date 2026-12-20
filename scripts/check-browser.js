import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import settings from './settings-check.js'
import quickStart from './quick-start-check.js'
import editor from './browser-check.js'
import customCharacter from './custom-character-check.js'
import creatorFirstRun from './check-creator-first-run.js'
import workspaceRecovery from './workspace-recovery-check.js'

await mkdir('output/playwright', { recursive: true })
const browser = await chromium.launch({ channel: process.env.SPRITEFORGE_BROWSER || undefined, executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
try {
  for (const check of [settings, quickStart, editor, customCharacter, creatorFirstRun, workspaceRecovery]) {
    const server = await testServer()
    const page = await browser.newPage()
    page.setDefaultTimeout(12000)
    try {
      const result = await check(page, server.url)
      assert.deepEqual(result.errors ?? result.browserErrors, [])
      console.log(result)
    } catch (error) {
      await page.screenshot({ path: 'output/playwright/failure.png' }).catch(() => {})
      throw error
    } finally {
      await server.stop()
      await page.close()
    }
  }
} finally {
  await browser.close()
}
