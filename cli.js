#!/usr/bin/env node
import { Engine, list } from './core/index.js'
import { readSync, writeFileSync } from 'node:fs'
import { projectRequestLimit } from './core/project-file-limits.js'
const [name, args = '{}', out] = process.argv.slice(2)
function readBoundedStdin(){
  const chunks=[],buffer=Buffer.allocUnsafe(65536)
  let total=0,n
  while((n=readSync(0,buffer,0,buffer.length,null))>0){
    total+=n
    if(total>projectRequestLimit)throw Error('Request too large')
    chunks.push(Buffer.from(buffer.subarray(0,n)))
  }
  return Buffer.concat(chunks).toString('utf8')
}
try {
  if (name === 'make') (await import('./core/quick.js')).quick()
  else if (name === 'serve') await import('./server.js')
  else if (name === 'workspace-backup' || name === 'workspace-restore') {
    const { copyWorkspaceFile } = await import('./core/workspace-disk-copy.js')
    const { defaultPath } = await import('./core/store.js')
    const tail = process.argv.slice(3)
    const restoring = name === 'workspace-restore'
    if (restoring ? tail.length !== 2 : tail.length < 1 || tail.length > 2 || (tail.length === 2 && tail[1] !== '--compact'))
      throw Error(restoring ? 'Usage: workspace-restore <backup.sqlite> <new-workspace.sqlite>' : 'Usage: workspace-backup <new-backup.sqlite> [--compact] (source: SPRITEFORGE_DB)')
    const result = await copyWorkspaceFile(restoring ? tail[0] : defaultPath, restoring ? tail[1] : tail[0], { restore: restoring, compact: !restoring && tail[1] === '--compact' })
    console.log(JSON.stringify({ ok: true, result }, null, 2))
  }
  else if (!name || name === 'list')
    console.log(
      list()
        .map((t) => t.name)
        .join('\n'),
    )
  else if (name === 'help') {
    const local = {
      'workspace-backup': 'workspace-backup <new-backup.sqlite> [--compact] (source: SPRITEFORGE_DB)',
      'workspace-restore': 'workspace-restore <backup.sqlite> <new-workspace.sqlite>',
    }
    console.log(JSON.stringify(local[args] ? { name:args, usage:local[args] } : list().find((t) => t.name === args) || list(), null, 2))
  }
  else {
    let params = JSON.parse(args === '-' ? readBoundedStdin() : args)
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
