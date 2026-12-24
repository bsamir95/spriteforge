// Full worst-case transport proof is intentionally separate from the parallel
// unit suite: multiple actual 30+ MB JSON roundtrips would contend for RAM.
import assert from 'node:assert/strict'
import { createCipheriv,createHash } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Engine } from '../core/index.js'
import { png } from '../core/raster.js'
import { studio } from '../sdk.js'
import { downloadWorkspaceBackup,readWorkspaceBackup } from '../core/workspace-backup.js'
import { projectRequestLimit,projectFileLimit } from '../core/project-file-limits.js'
import { testServer } from './test-server.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
const dir=mkdtempSync(join(tmpdir(),'sf-portable-v2-'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const call=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
const source=new Engine(':memory:')
const records={}
const noise=(w,h,seed)=>{const cipher=createCipheriv('aes-256-ctr',Buffer.alloc(32,seed),Buffer.alloc(16));return {w,h,data:Buffer.concat([cipher.update(Buffer.alloc(w*h*4)),cipher.final()])}}
let sdk,server,mcp
try{
 const projectId=call(source,'project.create',{name:'High entropy 2048 native'}).id
 const image=noise(2048,2048,7),expected=hash(image.data)
 const assetId=call(source,'image.import',{projectId,name:'Max native layer',png:png(image).toString('base64')}).assetId
 const initial=call(source,'project.export_file',{projectId}),archive=Buffer.from(initial.data,'base64')
 assert.ok(archive.length>18000000&&archive.length<projectFileLimit)
 const verify=(data,label)=>{
  const file=Buffer.isBuffer(data)?data:Buffer.from(data,'base64'),a=JSON.parse(file)
  assert.equal(a.version,2);assert.equal(a.encoding,'deflate-raw')
  const layer=a.project.assets[assetId].layers[0]
  assert.equal(layer.pixels,expected)
  assert.equal(hash(inflateRawSync(Buffer.from(a.blobs[layer.pixels],'base64'),{maxOutputLength:16777216})),expected)
  records[label]={archiveBytes:file.length,pixelSha256:expected}
 }
 verify(archive,'source')
 const backup=await downloadWorkspaceBackup(source.store);assert.ok(backup.length>16000000)
 const recovery=await readWorkspaceBackup(backup,projectId);assert.equal(recovery.data,initial.data)
 const reopened=call(source,'project.import_file',{data:recovery.data}).id;verify(call(source,'project.export_file',{projectId:reopened}).data,'backup')
 records.backup.workspaceBytes=backup.length
 // SDK uses actual file output and a separate workspace.
 sdk=studio({database:':memory:'})
 const destination=(await sdk.call('project.import_file',{data:initial.data})).result.id
 const file=join(dir,'sdk.spriteforge')
 await sdk.save('project.export_file',{projectId:destination},file)
 verify(readFileSync(file),'sdk');sdk.close();sdk=null
 // CLI accepts the large JSON request via stdin, not OS argv.
 const cliEnv={...process.env,SPRITEFORGE_DB:join(dir,'cli.sqlite')}
 const imported=spawnSync(process.execPath,['cli.js','project.import_file','-'],{input:JSON.stringify({data:initial.data}),env:cliEnv,encoding:'utf8',maxBuffer:2*1024*1024})
 assert.equal(imported.status,0,imported.stderr+imported.stdout.slice(0,1000))
 const cliId=JSON.parse(imported.stdout).result.id,cliFile=join(dir,'cli.spriteforge')
 const exported=spawnSync(process.execPath,['cli.js','project.export_file',JSON.stringify({projectId:cliId}),cliFile],{env:cliEnv,encoding:'utf8',maxBuffer:2*1024*1024})
 assert.equal(exported.status,0,exported.stderr+exported.stdout.slice(0,1000));verify(readFileSync(cliFile),'cli')
 server=await testServer()
 const rest=async(tool,args)=>{
  const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args})})
  const v=await r.json();assert.ok(v.ok,r.status+' '+JSON.stringify(v.error));return v.result
 }
 const restId=(await rest('project.import_file',{data:initial.data})).id
 verify((await rest('project.export_file',{projectId:restId})).data,'rest')
 const limitRoute=await fetch(server.url+'/project-file-limits.js');assert.ok(limitRoute.ok);assert.match(await limitRoute.text(),/24 \* 1024 \* 1024/)
 if(process.argv.includes('--browser')){
  const {chromium}=await import('playwright')
  const browser=await chromium.launch({channel:process.env.SPRITEFORGE_BROWSER||undefined,executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  try{
   const context=await browser.newContext({viewport:{width:1280,height:800},acceptDownloads:true})
   const page=await context.newPage();page.setDefaultTimeout(120000)
   await page.goto(server.url)
   await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
   const dialog=page.getByRole('dialog')
   await dialog.getByRole('button',{name:'Open editable project',exact:true}).click()
   const upload=join(dir,'max-native.spriteforge');writeFileSync(upload,archive)
   await dialog.getByLabel('Spriteforge project file').setInputFiles(upload)
   const importing=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postData()?.startsWith('{"tool":"project.import_file"'))
   await dialog.getByRole('button',{name:'Open project',exact:true}).click()
   const result=await (await importing).json();assert.ok(result.ok,result.error?.message)
   await dialog.waitFor({state:'hidden'})
   await page.locator('#top [data-do=project]').getByText('High entropy 2048 native',{exact:true}).waitFor()
   await page.locator('#top [data-do=project]').click()
   const downloading=page.waitForEvent('download')
   await page.getByText('Save editable project',{exact:true}).click()
   const downloaded=await downloading;const saved=join(dir,'browser.spriteforge');await downloaded.saveAs(saved)
   verify(readFileSync(saved),'browser')
   await context.close()
  }finally{await browser.close()}
 }
 await server.stop();server=null
 // The stock MCP stdio client otherwise defaults to 10 MiB; configure both
 // ends to the bounded 34 MiB envelope documented by Spriteforge.
 mcp=new Client({name:'portable-v2-proof',version:'1'})
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'},maxBufferSize:projectRequestLimit}))
 const invoke=async(tool,args,projectId='woodland')=>{
  const r=await mcp.callTool({name:'system.invoke',arguments:{tool,args,projectId}},undefined,{timeout:120000})
  assert.ok(!r.isError&&r.structuredContent?.ok,JSON.stringify(r.content).slice(0,1000))
  return r.structuredContent.result
 }
 const mid=(await invoke('project.import_file',{data:initial.data})).id
 verify((await invoke('project.export_file',{},mid)).data,'mcpCompactLean')
 await mcp.close();mcp=null
 // Raw data still under 48 MiB, but incompressible content exceeds file
 // budget when another 1024² RGBA raster is added. Never silently omit it.
 call(source,'image.import',{projectId,name:'Another noisy layer',png:png(noise(1024,1024,8)).toString('base64')})
 const version=source.store.row(projectId).version,tooBig=source.call('project.export_file',{projectId})
 assert.equal(tooBig.ok,false);assert.match(tooBig.error.message,/24 MiB.*Export fewer assets/)
 const selected=call(source,'project.export_file',{projectId,assetIds:[assetId]});verify(selected.data,'selectedFallback')
 assert.equal(selected.selection.retainedCount,1);assert.equal(source.store.row(projectId).version,version)
 console.log(JSON.stringify({width:2048,height:2048,rawBytes:image.data.length,outerBase64Chars:initial.data.length,records,overflowError:tooBig.error.message,sourceUnchangedByExport:true},null,2))
}finally{
 if(mcp)await mcp.close()
 if(server)await server.stop()
 if(sdk)sdk.close()
 source.store.db.close();rmSync(dir,{recursive:true,force:true})
}
