// Independently inspect any editable eight-view master. Run from repository root:
// node sample/character-archetype-pro/qa/archetype-check.mjs <project.spriteforge> <down-id> <32> <label>
// Optional OUTPUT_DIR (defaults to qa/<label>), TAGS=idle,walk,run, EXPORT_ENGINES=1. No external provider or project mutations.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {Engine} from '../../../core/index.js'
import {decode,png,region,resize} from '../../../core/raster.js'
import {testServer} from '../../../scripts/test-server.js'
const [fileArg,assetId,sizeText,label]=process.argv.slice(2),size=Number(sizeText)
assert.ok(fileArg&&assetId&&[16,32].includes(size)&&/^[a-z0-9-]+$/i.test(label??''),'Expected file, down-id, size 16/32, label')
const file=resolve(fileArg),out=resolve(process.env.OUTPUT_DIR??join(dirname(fileURLToPath(import.meta.url)),label));mkdirSync(out,{recursive:true})
const src=readFileSync(file),sha=b=>createHash('sha256').update(b).digest('hex'),dirs=['down','left','right','up','down-left','down-right','up-left','up-right'],tags=(process.env.TAGS??'idle,walk').split(',').filter(Boolean)
const normalized=a=>{const {projectId,...rest}=a;return rest}
const semantic=m=>({...m,frames:m.frames.map(({assetId,index,hitboxes,hurtboxes,...f})=>({...f,hitboxes:hitboxes??[],hurtboxes:hurtboxes??[]}))})
const archive=r=>unzipSync(Buffer.from(r.data,'base64'))
// Native pixel connectivity, no inference of unseen geometry or artistically desired detached components.
function pixels(im){
 const occupied=new Set(),edge={left:0,right:0,top:0,bottom:0},colors=new Set(),xs=[],ys=[]
 let partialAlpha=0
 for(let i=0;i<im.w*im.h;i++){
  const a=im.data[i*4+3];if(!a)continue
  const x=i%im.w,y=Math.floor(i/im.w);occupied.add(i);xs.push(x);ys.push(y)
  if(a!==255)partialAlpha++;colors.add(im.data.subarray(i*4,i*4+3).toString('hex'))
  if(x===0)edge.left++;if(x===im.w-1)edge.right++;if(y===0)edge.top++;if(y===im.h-1)edge.bottom++
 }
 const components=conn=>{
  const remaining=new Set(occupied),sizes=[]
  while(remaining.size){
   const start=remaining.values().next().value,q=[start];remaining.delete(start)
   for(let k=0;k<q.length;k++){
    const x=q[k]%im.w,y=Math.floor(q[k]/im.w)
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     if(!dx&&!dy||conn===4&&Math.abs(dx)+Math.abs(dy)!==1)continue
     if(x+dx<0||x+dx>=im.w||y+dy<0||y+dy>=im.h)continue
     const n=(y+dy)*im.w+x+dx;if(remaining.delete(n))q.push(n)
    }
   }
   sizes.push(q.length)
  }
  return sizes.sort((a,b)=>b-a)
 }
 return {opaque:occupied.size,partialAlpha,colors:colors.size,edge,bounds:occupied.size?[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]:null,components4:components(4),components8:components(8)}
}
const tmp=mkdtempSync(join(tmpdir(),'sf-archetype-')),db=join(tmp,'qa.sqlite'),e=new Engine(db),app=studio({database:db}),client=new Client({name:'native-archetype-qa',version:'1'}),env={...process.env,SPRITEFORGE_DB:db}
let server
const raw=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
try{
 const projectId=raw('project.import_file',{data:src.toString('base64')}).result.id
 const go=(t,params={})=>raw(t,{projectId,...params}).result,version=raw('workspace.inspect',{projectId}).version
 const state=structuredClone(e.store.load(projectId).p),master=state.assets[assetId],members=master.directionSet.members
 assert.deepEqual(Object.keys(members).sort(),[...dirs].sort());assert.equal(members.down,assetId);assert.equal(new Set(Object.values(members)).size,8)
 const params={projectId,assetId,tags,columns:8},result=(await app.call('character.export_direction_set',params));assert.ok(result.ok,result.error?.message)
 const expected=result.result,z=archive(expected),meta=expected.metadata,sheet=decode(Buffer.from(z['sheet.png']))
 assert.deepEqual(JSON.parse(Buffer.from(z['animations.json'])),meta);assert.deepEqual(meta.cell,[size,size]);assert.deepEqual(meta.directions,dirs)
 const records={},rendered=[]
 let layersChecked=0,framesChecked=0,allFramesChecked=0
 for(const d of dirs){
  const a=state.assets[members[d]]
  assert.deepEqual([a.width,a.height],[size,size]);assert.deepEqual(a.directionSet.members,members);assert.deepEqual(a.anchor,master.anchor);assert.deepEqual(a.pivot,master.pivot)
  assert.ok(a.skeleton?.bones.length&&a.skeleton?.bindings.length&&a.layers.length>1,'Expected editable rig: '+d)
  const bones=new Set(a.skeleton.bones.map(b=>b.id)),layerIds=new Set(a.layers.map(l=>l.id))
  assert.equal(bones.size,a.skeleton.bones.length);assert.equal(layerIds.size,a.layers.length)
  for(const b of a.skeleton.bones){assert.ok(!b.parent||bones.has(b.parent),d+' '+b.id);assert.ok(b.offset.every(Number.isFinite))}
  for(const b of a.skeleton.bindings){assert.ok(bones.has(b.boneId)&&layerIds.has(b.layerId));assert.ok(b.pivot.every(Number.isFinite))}
  layersChecked+=a.layers.length
  for(const f of a.frames){
   assert.ok(Number.isFinite(f.duration)&&f.duration>0)
   for(const k of Object.keys(f.bonePose??{}))assert.ok(bones.has(k))
   for(const k of Object.keys(f.overrides??{}))assert.ok(layerIds.has(k))
   if(f.layerOrder){assert.equal(new Set(f.layerOrder).size,f.layerOrder.length);assert.ok(f.layerOrder.every(k=>layerIds.has(k)))}
   allFramesChecked++
  }
  const frames=[]
  for(const tag of tags){
   const source=a.clips.find(c=>c.tag===tag&&c.direction===d),exported=meta.clips.find(c=>c.tag===tag&&c.direction===d)
   assert.ok(source&&exported,d+' missing '+tag);assert.equal(source.loop,true);assert.equal(exported.loop,true)
   assert.ok(source.order.length>=(tag==='walk'?2:1));assert.deepEqual(exported.frames.map(i=>meta.frames[i].index),source.order)
   for(const fi of exported.frames){
    const f=meta.frames[fi],original=a.frames[f.index]
    assert.equal(f.assetId,a.id);assert.equal(f.direction,d);assert.deepEqual(f.rect.slice(2),[size,size]);assert.deepEqual(f.anchor,a.anchor);assert.deepEqual(f.pivot,a.pivot);assert.equal(f.duration,original.duration);assert.equal(f.event,original.event??null)
    const native=decode(Buffer.from(go('render.preview',{assetId:a.id,frame:f.index}).data,'base64'));assert.deepEqual(native,region(sheet,...f.rect))
    const telemetry=pixels(native);assert.ok(telemetry.opaque>0,d+' empty '+tag+' '+f.index)
    frames.push({tag,index:f.index,duration:f.duration,hash:sha(native.data),...telemetry});framesChecked++
   }
  }
  records[d]={frameCount:a.frames.length,layerCount:a.layers.length,boneCount:bones.size,bindingCount:a.skeleton.bindings.length,unboundLayerNames:a.layers.filter(l=>!a.skeleton.bindings.some(b=>b.layerId===l.id)).map(l=>l.name),distinctWalkFrames:new Set(frames.filter(f=>f.tag==='walk').map(f=>f.hash)).size,frames}
  rendered.push(...frames)
 }
 const compare=r=>{assert.ok(r.ok,r.error?.message);const files=archive(r.result);assert.deepEqual(files['sheet.png'],z['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(files['animations.json'])),meta)}
 const cli=spawnSync(process.execPath,['cli.js','character.export_direction_set',JSON.stringify(params)],{env,encoding:'utf8',maxBuffer:10_000_000});assert.equal(cli.status,0,cli.stderr);compare(JSON.parse(cli.stdout))
 server=await testServer(db);const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.export_direction_set',args:params})});assert.equal(http.status,200);compare(await http.json())
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}));const {projectId:pid,...args}=params,m=await client.callTool({name:'system.invoke',arguments:{tool:'character.export_direction_set',projectId:pid,args}});compare(m.structuredContent)
 assert.equal(raw('workspace.inspect',{projectId}).version,version);assert.deepEqual(e.store.load(projectId).p,state)
 const portable=go('project.export_file'),reopen=raw('project.import_file',{data:portable.data}).result.id
 for(const d of dirs){
  const a=state.assets[members[d]],b=e.store.load(reopen).p.assets[a.id];assert.deepEqual(normalized(b),normalized(a))
  for(let i=0;i<a.frames.length;i++){assert.deepEqual(e.store.render(a,i),e.store.render(b,i));for(const l of a.layers)assert.deepEqual(e.store.render(a,i,l.id),e.store.render(b,i,l.id))}
 }
 const flat=raw('character.import_direction_set',{projectId:reopen,data:expected.data,name:'QA flattened return'}).result;assert.equal(flat.flattened,true)
 const ret=raw('character.export_direction_set',{projectId:reopen,assetId:flat.assetId,tags,columns:8}).result
 assert.deepEqual(semantic(ret.metadata),semantic(meta));assert.deepEqual(archive(ret)['sheet.png'],z['sheet.png'])
 assert.deepEqual(readFileSync(file),src);assert.deepEqual(e.store.load(projectId).p,state)
 if(process.env.EXPORT_ENGINES==='1'){
  let packs={}
  for(const engine of ['godot','phaser']){const bytes=Buffer.from(go('export.engine',{engine,ids:Object.values(members)}).data,'base64');writeFileSync(join(out,engine+'.zip'),bytes);packs[engine]=unzipSync(bytes)}
  assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']);assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json'])
  const atlas=decode(Buffer.from(packs.godot['atlas.png'])),clips=JSON.parse(Buffer.from(packs.godot['animations.json']))
  assert.equal(clips.length,meta.clips.length)
  for(const clip of clips){const sourceClip=meta.clips.find(c=>c.direction===clip.direction&&c.tag===clip.tag);assert.ok(sourceClip);assert.equal(clip.frames.length,sourceClip.frames.length);assert.equal(clip.loop,sourceClip.loop);for(let i=0;i<clip.frames.length;i++){const a=clip.frames[i],b=meta.frames[sourceClip.frames[i]];assert.equal(a.ms,b.duration);assert.equal(a.event??null,b.event??null);assert.deepEqual(a.anchor,b.anchor);assert.deepEqual(a.pivot,b.pivot);assert.deepEqual(region(atlas,...a.rect),region(sheet,...b.rect))}}
 }
 writeFileSync(join(out,'native-sheet.png'),z['sheet.png']);writeFileSync(join(out,'native-sheet-4x.png'),png(resize(sheet,sheet.w*4,sheet.h*4)))
 const proof={label,nativeCanvas:[size,size],sourceHash:sha(src),sheetHash:sha(z['sheet.png']),group:members,directions:8,clips:meta.clips.length,exportedUniqueFrames:meta.frames.length,frameOccurrencesChecked:framesChecked,sourceFramesChecked:allFramesChecked,layersChecked,portableExactAllLayerFrames:true,flattenedSheetRoundtripExact:true,sdkCliRestLeanMcpExact:true,readOnlySource:true,boundaryContactFrames:rendered.filter(f=>Object.values(f.edge).some(Boolean)).length,partialAlphaFrames:rendered.filter(f=>f.partialAlpha>0).length,disconnected4Frames:rendered.filter(f=>f.components4.length>1).length,disconnected8Frames:rendered.filter(f=>f.components8.length>1).length,limitations:'Boundary contact is not proof of clipping. Alpha components may be intentional. No artistic, joint-contact, or visual-direction inference.',records}
 writeFileSync(join(out,'archetype-proof.json'),JSON.stringify(proof,null,2)+'\n');console.log({...proof,records:undefined})
}finally{await client.close();await server?.stop();app.close();e.store.db.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
