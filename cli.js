#!/usr/bin/env node
import { Engine, list } from './core/index.js'
import { readFileSync, writeFileSync } from 'node:fs'
const [name, args = '{}', out] = process.argv.slice(2)
try {
  if (name === 'make') (await import('./core/quick.js')).quick()
  else if (name === 'serve') await import('./server.js')
  else if (!name || name === 'list')
    console.log(
      list()
        .map((t) => t.name)
        .join('\n'),
    )
  else if (name === 'help')
    console.log(JSON.stringify(list().find((t) => t.name === args) || list(), null, 2))
  else {
    let params = JSON.parse(args === '-' ? readFileSync(0, 'utf8') : args)
    let r = await new Engine().execute(name, params)
    if (!r.ok) process.exitCode = 1
    if (out && r.result?.data) {
      writeFileSync(out, Buffer.from(r.result.data, 'base64'), { flag: 'wx' })
      delete r.result.data
      delete r.result.contactSheet
      r.result.file = out
    }
    console.log(JSON.stringify(r, null, 2))
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
