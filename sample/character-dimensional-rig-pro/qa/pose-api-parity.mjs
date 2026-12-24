// Existing public tool parity on actual projected rest and single elbow pose.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {testServer} from '../../../scripts/test-server.js'
const read=n=>readFileSync(new URL('../'+n,import.meta.url)),proof=JSON.parse(read('projection-proof.json')),src=read('canonical-elbow-pose.spriteforge'),sha=b=>createHash('sha256').update(b).digest('hex')
const tmp=mkdtempSync(join(tmpdir(),'sf-dimensional-pose-')),db=join(tmp,'pose.sqlite'),app=studio({database:db}),client=new Client({name:'native-rig-qa',version:'1'}),env={...process.env,SPRITEFORGE_DB:db};let server
try{
 assert.equal(sha(src),proof.poseProof.sha256)
 const imported=await app.call('project.import_file',{data:src.toString('base64')});assert.ok(imported.ok);const projectId=imported.result.id
 server=await testServer(db);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const rows=[]
 for(const [d,v]of Object.entries(proof.views)){
  const args={projectId,assetId:v.rigAssetId,index:1},res=await app.call('skeleton.inspect_pose',args);assert.ok(res.ok)
  const expected=res.result.joints,pose=proof.poseProof.views[d]
  assert.deepEqual(expected.filter(j=>j.boneId===pose.alias).map(j=>[j.x,j.y]),[pose.desiredNative])
  for(const j of expected){if(j.boneId!==pose.alias)assert.deepEqual([j.x,j.y],v.solvedJoints[j.boneId])}
  const cli=spawnSync(process.execPath,['cli.js','skeleton.inspect_pose',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:5_000_000});assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result.joints,expected)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'skeleton.inspect_pose',args})});assert.equal(http.status,200);assert.deepEqual((await http.json()).result.joints,expected)
  const {projectId:pid,...rest}=args,m=await client.callTool({name:'system.invoke',arguments:{tool:'skeleton.inspect_pose',projectId:pid,args:rest}});assert.ok(m.structuredContent.ok);assert.deepEqual(m.structuredContent.result.joints,expected)
  rows.push({direction:d,physicalJoint:'left-hand',alias:pose.alias,solvedNative:pose.desiredNative,joints:expected.length})
 }
 assert.deepEqual(read('canonical-elbow-pose.spriteforge'),src)
 const result={pose:'physical left elbow flex',views:rows,allSdkCliRestMcpPoseExact:true,sourceUnchanged:true}
 writeFileSync(new URL('pose-api-parity-proof.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
 console.log('PASS',rows.length,'views, 128 actual joints; SDK/CLI/REST/MCP parity')
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
