// Native eight orientation export parity. No claim of bədii acceptance.
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {decode,region,png} from '../../../core/raster.js'
import {testServer} from '../../../scripts/test-server.js'
const read=n=>readFileSync(new URL('../native-skin/'+n,import.meta.url)),proof=JSON.parse(read('proof.json')),sha=b=>createHash('sha256').update(b).digest('hex')
const src=read('canonical-skin.spriteforge'),tmp=mkdtempSync(join(tmpdir(),'sf-turntable-')),db=join(tmp,'turn.sqlite'),app=studio({database:db}),client=new Client({name:'native-turntable',version:'1'}),env={...process.env,SPRITEFORGE_DB:db};let server
try{
 assert.equal(sha(src),proof.projectHash)
 const r=await app.call('project.import_file',{data:src.toString('base64')});assert.ok(r.ok);const projectId=r.result.id,assetId=proof.linked.down
 assert.equal(sha(readFileSync(new URL('../../character-art-direction-pro/side-refinement/herbalist.spriteforge',import.meta.url))),proof.sourceHash)
 const asset=(await app.call('asset.inspect',{projectId,assetId})).result.asset
 const args={projectId,assetId,tags:[asset.frames[0].tag||'Idle'],columns:1}
 const sdk=await app.call('character.export_direction_set',args);assert.ok(sdk.ok,sdk.error?.message)
 const z=unzipSync(Buffer.from(sdk.result.data,'base64')),meta=JSON.parse(Buffer.from(z['animations.json'])),sheet=decode(Buffer.from(z['sheet.png']))
 assert.equal(meta.directions.length,8);assert.deepEqual(meta.cell,[32,32]);assert.equal(meta.frames.length,8)
 const observedEyeCount={}; for(const f of meta.frames){
   const expected=decode(read(f.direction+'.png'));assert.deepEqual(region(sheet,...f.rect),expected)
   const markers=proof.records[f.direction].headMarkers;
   for(const marker of Object.values(markers)){
    const [x,y]=marker.native,off=(y*32+x)*4;
    assert.equal('#'+expected.data.subarray(off,off+3).toString('hex'),marker.color)
    assert.equal(expected.data[off+3],255)
   }
   observedEyeCount[f.direction]=0;for(let i=0;i<expected.data.length;i+=4)if(expected.data[i+3]===255&&expected.data.subarray(i,i+3).toString('hex')==='392a3d')observedEyeCount[f.direction]++
   assert.equal(observedEyeCount[f.direction],Object.keys(markers).filter(k=>k.endsWith('-eye')).length)
   const a=(await app.call('asset.inspect',{projectId,assetId:proof.linked[f.direction]})).result.asset
   assert.equal(a.skeleton.bones.length,16);assert.equal(a.skeleton.bindings.length,16);assert.equal(a.layers.length,16);
   const render=(await app.call('render.preview',{projectId,assetId:a.id,frame:0})).result;assert.equal(sha(Buffer.from(render.data,'base64')),proof.records[f.direction].hash)
   const pose=(await app.call('skeleton.inspect_pose',{projectId,assetId:a.id,index:0})).result;assert.equal(pose.joints.length,16);assert.deepEqual(pose.joints,proof.records[f.direction].joints)
   const previous=proof.baseline[f.direction];const oldRender=(await app.call('render.preview',{projectId,assetId:previous.id,frame:0})).result;assert.equal(sha(Buffer.from(oldRender.data,'base64')),previous.sha)
   if(previous.layers){const original=(await app.call('asset.inspect',{projectId,assetId:previous.id})).result.asset; for(const l of original.layers){const lr=(await app.call('render.preview',{projectId,assetId:original.id,frame:0,layerId:l.id})).result;assert.equal(sha(Buffer.from(lr.data,'base64')),previous.layers[l.name])}}
   assert.deepEqual(f.anchor,[.5,29/32])
 }
 const compare=x=>{const a=unzipSync(Buffer.from(x.data,'base64'));assert.deepEqual(a['sheet.png'],z['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(a['animations.json'])),meta)}
 const cli=spawnSync(process.execPath,['cli.js','character.export_direction_set',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:5_000_000});assert.equal(cli.status,0,cli.stderr);compare(JSON.parse(cli.stdout).result)
 server=await testServer(db);const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.export_direction_set',args})});assert.equal(http.status,200);compare((await http.json()).result)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}));const {projectId:pid,...rest}=args,m=await client.callTool({name:'system.invoke',arguments:{tool:'character.export_direction_set',projectId:pid,args:rest}});assert.ok(m.structuredContent.ok);compare(m.structuredContent.result)
 assert.deepEqual(read('canonical-skin.spriteforge'),src)
 console.log(JSON.stringify({candidate:'canonical 3D projection skin diagnostic',nativeCanvas:[32,32],directions:meta.directions,frames:8,bonesPerView:16,layersPerView:16,anchor:[16,29],eyeCountByDirection:observedEyeCount,sourceUnchanged:true,sourceAndBaselineRenderExact:true,solvedJointsExact:true,sdkCliRestMcpExact:true,sha256:sha(z['sheet.png'])},null,2))
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
