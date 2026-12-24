import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {projectDependencies} from '../core/project-dependencies.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'

const success=(e,tool,args={})=>{
 const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result
}
function fixture(e){
 const projectId=success(e,'project.create',{name:'Dependency QA'}).id
 const call=(tool,args={})=>success(e,tool,{projectId,...args})
 const raw=(tool,args={})=>e.call(tool,{projectId,...args})
 const add=id=>call('asset.create',{id,name:id,width:32,height:32}).asset
 const patch=fn=>{const {p,row}=e.store.load(projectId);fn(p);e.store.save(p,row,'QA controlled legacy mutation')}
 const snapshot=()=>({p:e.store.load(projectId).p,row:e.store.row(projectId),counts:Object.fromEntries(['projects','revisions','blobs'].map(k=>[k,e.store.db.prepare('SELECT count(*) n FROM '+k).get().n]))})
 const reject=(tool,args)=>{const old=snapshot(),r=raw(tool,args);assert.equal(r.ok,false,tool);assert.deepEqual(snapshot(),old);return r.error}
 return {projectId,call,raw,add,patch,snapshot,reject}
}
test('typed graph prevents deletion through implicit scene, atlas, style-master and direction membership links',()=>{
 const e=new Engine(':memory:')
 try{
  const f=fixture(e),prop=f.add('prop'),ref=f.add('ref'),master=f.add('master'),source=f.add('component')
  f.call('draw.set_pixel',{assetId:prop.id,x:3,y:3,color:'#ab8811'})
  const product=f.add('assembly');f.call('asset.update',{assetId:product.id,patch:{references:[source.id]}})
  const map=f.call('tileset.save',{name:'Map',materialPair:'grass-soil',grid:['0000','0110','0110','0000']})
  const scene=f.call('scene.stage.save',{name:'Scene',scene:{mapId:map.assetId,props:[{assetId:prop.id,x:40,y:60}],spawn:[0,0],blocked:[]}})
  // Explicit user reference lists are not the sole source of truth.
  f.call('asset.update',{assetId:map.assetId,patch:{references:[]}})
  f.call('asset.update',{assetId:scene.assetId,patch:{references:[]}})
  f.patch(p=>{p.style.references=[ref.id];p.style.masters=[master.id]})
  const m={down:'down',left:'left',right:'right',up:'up'}
  Object.keys(m).forEach(f.add)
  f.patch(p=>{for(const id of Object.values(m))p.assets[id].directionSet={id:'native-group',members:{...m}}})
  const otherMap=f.call('tileset.save',{name:'Other map',materialPair:'grass-soil',grid:['000000','011110','011110','000000']})
  const geometryBackup=f.call('project.export_file')
  const malformed=JSON.parse(Buffer.from(geometryBackup.data,'base64'))
  for(const change of [
    p=>{p.assets[scene.assetId].sceneStage.spawn=[31,31]},
    p=>{p.assets[scene.assetId].sceneStage.blocked=[[0,0]]},
    p=>{p.assets[scene.assetId].sceneStage.props[0].anchor=[255,255]},
    p=>{p.assets[scene.assetId].sceneStage.mapId=otherMap.assetId},
  ]){const bad=structuredClone(malformed);change(bad.project);assert.equal(f.reject('project.import_file',{data:Buffer.from(JSON.stringify(bad)).toString('base64')}).code,'INVALID_ARGUMENT')}
  const graph=projectDependencies(f.snapshot().p)
  assert.equal(graph.issues.length,0)
  const kinds=new Set(graph.edges.filter(e=>e.hard).map(e=>e.kind))
  for(const kind of ['scene.map','scene.prop','map.atlas','style.master','style.reference','direction.member','asset.reference'])assert.ok(kinds.has(kind),kind)
  for(const assetId of [prop.id,ref.id,master.id,source.id,map.assetId,map.atlasId,'left'])
    assert.equal(f.reject('asset.delete',{assetId}).code,'DEPENDENCY_CONFLICT')
  const duplicate=f.call('asset.duplicate',{assetId:'down'}).assetId
  assert.equal(f.reject('asset.update',{assetId:duplicate,patch:{references:[]}}).code,'DEPENDENCY_CONFLICT')
  f.call('asset.delete',{assetId:duplicate})
  // Removing actual links, not their cached render, makes a normal delete safe.
  f.call('scene.stage.save',{scene:{mapId:map.assetId,props:[],spawn:[0,0],blocked:[]},replaceAssetId:scene.assetId})
  f.call('asset.delete',{assetId:prop.id})
  const old=f.snapshot();assert.equal(f.reject('workflow.batch',{steps:[{tool:'asset.create',args:{name:'Temporary',width:8,height:8}},{tool:'asset.delete',args:{assetId:map.atlasId}}]}).code,'DEPENDENCY_CONFLICT')
  assert.deepEqual(f.snapshot(),old)
  const authored=f.call('tileset.save',{name:'Authored map',baseTiles:brickPair().baseTiles,grid:['0000','0110','0110','0000']})
  const layerId=f.snapshot().p.assets[authored.atlasId].tileset.authoredSourceLayer
  assert.ok(layerId)
  f.call('layer.update',{assetId:authored.atlasId,layerId,patch:{locked:false}})
  assert.equal(f.reject('layer.delete',{assetId:authored.atlasId,layerId}).code,'DEPENDENCY_CONFLICT')
 }finally{e.store.db.close()}
})

test('portable full/selected copies reject dangling and asymmetric direction data atomically; legacy database can repair in place',()=>{
 const e=new Engine(':memory:')
 try{
  const f=fixture(e),m={down:'down',left:'left',right:'right',up:'up'}
  Object.keys(m).forEach(f.add)
  f.patch(p=>{for(const id of Object.values(m))p.assets[id].directionSet={id:'native-group',members:{...m}}})
  const d=f.call('asset.duplicate',{assetId:'down'}).assetId
  const full=f.call('project.export_file'),selected=f.call('project.export_file',{assetIds:[d]})
  assert.deepEqual(selected.selection.retainedAssetIds,[...Object.values(m),d].sort())
  assert.ok(f.call('project.import_file',{data:full.data}).id)
  const broken=JSON.parse(Buffer.from(full.data,'base64'))
  broken.project.assets.left.directionSet.id='other'
  for(const corrupt of [broken,(()=>{const p=structuredClone(broken);p.project.assets.left.directionSet.id='native-group';delete p.project.assets.up;return p})()]){
    const before=f.snapshot(),r=f.raw('project.import_file',{data:Buffer.from(JSON.stringify(corrupt)).toString('base64')})
    assert.equal(r.ok,false);assert.deepEqual(f.snapshot(),before)
  }
  // A historic broken record may still be read and repaired. New dangling
  // edges are forbidden even in that database.
  f.patch(p=>{p.assets.right.references=['historic-missing']})
  assert.equal(f.raw('project.export_file').ok,false)
  f.call('asset.update',{assetId:'down',patch:{description:'Safe unrelated edit'}})
  f.call('asset.update',{assetId:'right',patch:{references:[]}})
  assert.equal(projectDependencies(f.snapshot().p).issues.length,0)
  assert.ok(f.raw('project.export_file').ok)
 }finally{e.store.db.close()}
})

test('SDK CLI REST and compact MCP reject identical live dependency without changing a revision',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sprite-dependency-')),database=join(dir,'test.db')
 const e=new Engine(database);let server,client
 t.after(async()=>{if(client)await client.close();if(server)await server.stop();e.store.db.close();rmSync(dir,{recursive:true,force:true})})
 const f=fixture(e),a=f.add('linked-asset'),b=f.add('linked-parent')
 f.call('asset.update',{assetId:b.id,patch:{references:[a.id]}})
 const args={projectId:f.projectId,assetId:a.id},before=f.snapshot(),expected=f.reject('asset.delete',{assetId:a.id})
 const app=studio({database})
 try{await assert.rejects(()=>app.call('asset.delete',args),/still referenced/)}finally{app.close?.()}
 const cli=spawnSync(process.execPath,['cli.js','asset.delete',JSON.stringify(args)],{encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database}})
 const c=JSON.parse(cli.stdout);assert.equal(c.ok,false);assert.equal(c.error.code,expected.code);assert.equal(c.error.message,expected.message)
 server=await testServer(database)
 const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tool:'asset.delete',args})})
 const rest=await response.json();assert.equal(rest.ok,false);assert.equal(rest.error.code,expected.code);assert.equal(rest.error.message,expected.message)
 client=new Client({name:'dependency-integrity-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
 const reply=await client.callTool({name:'system.invoke',arguments:{tool:'asset.delete',args:{assetId:a.id},projectId:f.projectId}})
 const envelope=reply.structuredContent??JSON.parse(reply.content.find(c=>c.type==='text').text)
 assert.equal(envelope.ok,false);assert.equal(envelope.error.code,expected.code);assert.equal(envelope.error.message,expected.message)
 assert.deepEqual(f.snapshot(),before)
})
