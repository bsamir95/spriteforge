import assert from 'node:assert/strict'
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {Engine} from '../../../core/index.js'
const archive=await readFile(resolve(process.argv[2])),out=resolve(process.argv[3]),raw=JSON.parse(archive)
const dir=await mkdtemp(join(tmpdir(),'sf-g-workflow-')),database=join(dir,'qa.sqlite')
const env={...process.env,SPRITEFORGE_DB:database},e=new Engine(database),sdk=studio({database}),client=new Client({name:'G workflow proof',version:'1'})
const run=(name,args)=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
const proof=[]
try{
 const projectId=run('project.import_file',{data:archive.toString('base64')}).result.id
 const original=Object.values(raw.project.assets)[0],assetId=original.id
 const version=run('workspace.inspect',{projectId}).version
 // Exact raw mask bytes after restore, not just list counts/bounds.
 const restored=JSON.parse(Buffer.from(run('project.export_file',{projectId}).result.data,'base64'))
 const a=restored.project.assets[assetId];assert.deepEqual(a.materialMasks,original.materialMasks)
 for(const m of a.materialMasks)assert.equal(restored.blobs[m.mask],raw.blobs[m.mask])
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 for(const name of ['material_masks.list','reference_style.fit']){
  const args={projectId,assetId,expectedVersion:version}
  const actual=run(name,args).result
  assert.deepEqual((await sdk.call(name,args)).result,actual)
  const cli=spawnSync(process.execPath,['cli.js',name,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:4_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,actual)
  const {expectedVersion,projectId:pid,...argsOnly}=args
  const mcp=await client.callTool({name:'system.invoke',arguments:{tool:name,args:argsOnly,projectId:pid,expectedVersion}})
  assert.ok(mcp.structuredContent.ok,JSON.stringify(mcp.structuredContent.error));assert.deepEqual(mcp.structuredContent.result,actual)
  assert.equal(run('workspace.inspect',{projectId}).version,version)
  proof.push({name,sdk:true,cli:true,compactLeanMCP:true,readOnly:true})
 }
 await writeFile(out,JSON.stringify({sourceArchive:process.argv[2].split('/').at(-1),maskBlobsExact:a.materialMasks.length,proof},null,2)+'\n')
 console.log('PASS',a.materialMasks.length,'raw reviewed mask blobs and 2 exact transport calls')
}finally{await client.close();await sdk.close();e.store.db.close();await rm(dir,{recursive:true,force:true})}
