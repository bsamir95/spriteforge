import './automation.js'
import './advanced.js'
import './delivery.js'
import './studio.js'
import './edit.js'
import './generate.js'
import './production.js'
import './knowledge.js'
import './workflows.js'
import './motion.js'
import './providers.js'
import './project-file.js'
import './skeleton-authoring.js'
import './character-appearance.js'
import { pathToFileURL } from 'node:url'
import { resolve, delimiter } from 'node:path'
import { register } from './registry.js'
import { registerProvider } from './providers.js'
for (const entry of (process.env.SPRITEFORGE_PLUGINS || '').split(delimiter).filter(Boolean)) {
  const plugin = await import(pathToFileURL(resolve(entry)).href)
  await plugin.default({ register, registerProvider })
}
export * from './registry.js'
