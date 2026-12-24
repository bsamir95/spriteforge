import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {decode,region} from '../core/raster.js'
const file=n=>readFileSync(new URL('../sample/character-animation-original-pro/'+n,import.meta.url))
const proof=JSON.parse(file('motion/proof.json')),source=JSON.parse(file('art/worker-original.spriteforge')).project
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=s=>decode(Buffer.from(s,'base64')),files=s=>unzipSync(Buffer.from(s,'base64'))
const dirs=['down','left','right','up'],tags=['idle','walk','run','water']
const normalized=a=>{const{projectId,...rest}=a;return rest}
function semantic(m){return{...m,frames:m.frames.map(({assetId,index,hitboxes,hurtboxes,...f})=>({...f,hitboxes:hitboxes??[],hurtboxes:hurtboxes??[]}))}}
function checkArchive(archive,expected){
 const raw=files(archive.data),old=files(expected.data)
 assert.deepEqual(archive.metadata,expected.metadata)
 assert.deepEqual(raw['sheet.png'],old['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(raw['animations.json'])),expected.metadata)
}
test('real 32px original worker: all clips/native RGBA, immutable source and duplicate, held contacts, archive and actual SDK/CLI/REST/lean MCP',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-original-worker-qa-')),database=join(dir,'qa.sqlite'),e=new Engine(database)
 const sdk=studio({database}),client=new Client({name:'original-worker-independent',version:'1'}),env={...process.env,SPRITEFORGE_DB:database}
 let server
 const raw=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
 try{
  const motion=file('motion/worker-motion.spriteforge'),projectId=raw('project.import_file',{data:motion.toString('base64')}).result.id
  const run=(t,a={})=>raw(t,{projectId,...a}),go=(t,a={})=>run(t,a).result,ver=()=>run('workspace.inspect').version,snap=()=>structuredClone(e.store.load(projectId).p)
  const old=snap(),version=ver(),allowed=new Set(Object.values(proof.palette).map(c=>c.toLowerCase()))
  const args={projectId,assetId:proof.group.down,tags,columns:8},exp=raw('character.export_direction_set',args).result
  const frozen={data:file('motion/worker-directional.zip').toString('base64'),metadata:proof.exportMetadata}
  checkArchive(exp,frozen)
  assert.deepEqual(exp.metadata.directions,dirs);assert.deepEqual(exp.metadata.cell,[32,32]);assert.equal(exp.metadata.frames.length,104);assert.equal(exp.metadata.clips.length,16)
  const sheet=decode(Buffer.from(files(exp.data)['sheet.png'])),render=(id,index=0)=>go('render.preview',{assetId:id,frame:index}).data
  let pixels=0,contactRanges=0
  for(const d of dirs){
   const sid=proof.sourceIds[d],id=proof.group[d],duplicate=proof.duplicate[d],asset=old.assets[id],donor=old.assets[proof.donor[d]]
   assert.deepEqual(normalized(old.assets[sid]),normalized(source.assets[sid]));assert.equal(render(sid),file('art/'+d+'.png').toString('base64'))
   assert.notEqual(id,sid);assert.equal(asset.layers.length,18);assert.equal(asset.skeleton.bindings.length,18)
   assert.deepEqual(asset.frames.map(({tag,duration,event})=>[tag,duration,event]),donor.frames.filter(f=>tags.includes(f.tag)).map(({tag,duration,event})=>[tag,duration,event]))
   assert.deepEqual(asset.clips.map(c=>[c.tag,c.loop]).sort(),tags.map(c=>[c,c!=='water']).sort())
   assert.deepEqual(asset.anchor,[.5,29/32]);assert.deepEqual(asset.pivot,[.5,.5])
   const can=asset.layers.find(l=>l.name==='Watering can'),binding=asset.skeleton.bindings.find(b=>b.layerId===can.id)
   assert.equal(binding.boneId,'near-hand');assert.deepEqual(binding.pivot,JSON.parse(file('art/proof.json')).equipmentPivots[d])
   const poses=new Map()
   for(const f of exp.metadata.frames.filter(f=>f.direction===d)){
    assert.equal(f.assetId,id);assert.deepEqual(f.rect.slice(2),[32,32]);assert.deepEqual(f.anchor,asset.anchor);assert.deepEqual(f.pivot,asset.pivot)
    const a=asset.frames[f.index];assert.equal(f.duration,a.duration);assert.equal(f.event,a.event??null);assert.equal(f.loop,f.tag!=='water')
    const b=Buffer.from(render(id,f.index),'base64'),im=decode(b);assert.deepEqual(im,region(sheet,...f.rect));assert.equal(render(duplicate,f.index),b.toString('base64'))
    const record=proof.reports[d].frames.find(x=>x.frame===f.index);assert.equal(sha(b),record.hash)
    let opaque=0
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){const at=(y*32+x)*4,alpha=im.data[at+3];assert.ok(alpha===0||alpha===255);if(alpha){opaque++;assert.ok(x>0&&x<31&&y>0&&y<31);assert.ok(allowed.has('#'+im.data.subarray(at,at+3).toString('hex')))}}
    assert.ok(opaque>100);pixels+=opaque
    const pose=go('skeleton.inspect_pose',{assetId:id,index:f.index});assert.ok(pose.contacts.every(c=>c.error<=.01));poses.set(f.index,pose)
   }
   for(const c of proof.contactsByView[d].after){
    const clip=exp.metadata.clips.find(x=>x.tag===c.tag&&x.direction===d),frames=clip.frames.map(i=>exp.metadata.frames[i])
    let elapsed=0,initial=null,drift=0
    for(let pos=c.start;pos<=c.end;pos++){
     const f=frames[pos],joint=poses.get(f.index).joints.find(j=>j.boneId===c.boneId)
     assert.ok(joint);const world=[joint.x+c.velocity[0]*elapsed/1000,joint.y+c.velocity[1]*elapsed/1000];initial??=world;drift=Math.max(drift,Math.hypot(world[0]-initial[0],world[1]-initial[1]));elapsed+=f.duration
    }
    assert.ok(Math.abs(drift-c.drift)<.000001);assert.ok(drift<=.01);contactRanges++
   }
  }
  assert.equal(contactRanges,16);assert.ok(pixels>20000)
  assert.equal(ver(),version);assert.deepEqual(snap(),old)
  const auditArgs={projectId,assetId:proof.group.down,linkedSet:true,tags,preview:{tag:'walk',positions:[0,2,4,6],cellSize:32},palette:{source:{kind:'colors',colors:[...allowed]}}}
  const a=raw('quality.audit_animation',auditArgs).result;assert.equal(a.validation.visual,'Human Review Required');assert.equal(a.validation.issues.filter(x=>x.code==='missing-clip').length,0)
  server=await testServer(database);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  for(const [tool,params,expected] of [['character.export_direction_set',args,exp],['quality.audit_animation',auditArgs,a]]){
   const compare=r=>tool==='character.export_direction_set'?checkArchive(r,expected):assert.deepEqual(r,expected)
   compare((await sdk.call(tool,params)).result)
   const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(params)],{env,encoding:'utf8',maxBuffer:12_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout);compare(JSON.parse(cli.stdout).result)
   const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args:params})});assert.equal(http.status,200);compare((await http.json()).result)
   const {projectId:pid,...rest}=params,m=await client.callTool({name:'system.invoke',arguments:{tool,args:rest,projectId:pid}})
   assert.equal(m.structuredContent.ok,true,JSON.stringify(m.structuredContent.error))
   if(tool==='character.export_direction_set')compare(m.structuredContent.result)
   else{const image=m.content.find(c=>c.type==='image');assert.equal(image.data,expected.data);assert.equal(m.structuredContent.result.data,undefined);compare({...m.structuredContent.result,data:image.data})}
  }
  assert.deepEqual(snap(),old);assert.equal(ver(),version)
  // A real isolated frame edit is a cel override, never a shared layer or original source mutation.
  const editId=proof.duplicate.down,layer=old.assets[editId].layers.find(l=>l.name==='Tunic'),before0=render(editId,0),before1=render(editId,1)
  go('draw.set_pixel',{assetId:editId,layerId:layer.id,frame:0,x:16,y:18,color:'#eac58a'})
  const edited=snap().assets[editId];assert.ok(edited.frames[0].overrides[layer.id]);assert.equal(edited.layers.find(l=>l.id===layer.id).pixels,layer.pixels)
  assert.notEqual(render(editId,0),before0);assert.equal(render(editId,1),before1);assert.deepEqual(snap().assets[proof.group.down],old.assets[proof.group.down])
  go('history.undo');assert.deepEqual(snap(),old)
  // Directional sheet restore is intentionally flattened. Portable project, in contrast, preserves rigs.
  const flattened=go('character.import_direction_set',{name:'QA flattened roundtrip',data:exp.data})
  assert.equal(flattened.flattened,true)
  const re=go('character.export_direction_set',{assetId:flattened.assetId,tags,columns:8})
  assert.deepEqual(semantic(re.metadata),semantic(exp.metadata));assert.deepEqual(files(re.data)['sheet.png'],files(exp.data)['sheet.png'])
  const reopen=raw('project.import_file',{data:go('project.export_file').data}).result.id
  for(const d of dirs){const x=e.store.load(reopen).p.assets[proof.group[d]];assert.deepEqual(normalized(x),normalized(old.assets[proof.group[d]]))}
  assert.equal(raw('render.preview',{projectId:reopen,assetId:proof.group.down,frame:4}).result.data,render(proof.group.down,4))
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
