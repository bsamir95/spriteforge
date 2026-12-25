import { spawnSync } from 'node:child_process'
import { sourcePreviewTests } from './source-preview-policy.js'

const result = spawnSync(process.execPath, ['--test', ...sourcePreviewTests], { stdio: 'inherit' })
if (result.error) throw result.error
if (result.status !== 0) process.exitCode = result.status ?? 1
