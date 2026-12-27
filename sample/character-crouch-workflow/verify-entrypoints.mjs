import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
const dir=resolve(process.argv[2]??'sample/character-crouch-workflow/proof')
const proof=JSON.parse(readFileSync(join(dir,'proof.json'))),assetId=proof.assetId
const sha=b=>createHash('sha256').update(b).digest('hex')
const scratch=mkdtempSync(join(tmpdir(),'sf-crouch-')),env={...process.env,SPRITEFORGE_DB:join(scratch,'studio.sqlite')}
const cli=(tool,args,out)=>JSON.parse(execFileSync(process.execPath,['cli.js',tool,'-',...(out?[out]:[])],{input:JSON.stringify(args),env,maxBuffer:8*1024*1024,timeout:30000}))
const client=new Client({name:'crouch-proof',version:'0.1.0'})
try {
 const importResult=cli('project.import_file',{data:readFileSync(join(dir,'crouch-editable.spriteforge')).toString('base64')})
 assert.ok(importResult.ok);const projectId=importResult.result.id
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}),{timeout:30000})
 for(const f of proof.frames){
  const result=cli('render.preview',{projectId,assetId,frame:f.index},join(scratch,'frame-'+f.index+'.png'))
  assert.ok(result.ok);assert.equal(sha(readFileSync(result.result.file)),f.hash)
  const r=await client.callTool({name:'render.preview',arguments:{projectId,assetId,frame:f.index}},undefined,{timeout:30000})
  assert.ok(!r.isError,JSON.stringify(r));assert.equal(sha(Buffer.from(r.content.find(v=>v.type==='image').data,'base64')),f.hash)
 }
 writeFileSync(join(dir,'entrypoints.json'),JSON.stringify({CLI:proof.frames.length,compactLeanMCP:proof.frames.length,renderHashesExact:true},null,2)+'\n')
 console.log('PASS CLI and compact/lean MCP 7/7 native frames')
}finally{await client.close();rmSync(scratch,{recursive:true,force:true})}
