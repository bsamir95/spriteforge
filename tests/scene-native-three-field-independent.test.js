import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {decode} from '../core/raster.js'
import {makeNativeCarryScene} from '../sample/character-scene-carry-pro/fixture.mjs'
import {createFieldArt} from '../sample/character-scene-field-pro/field-art.mjs'
import {leanMcpResponse} from '../core/mcp-response.js'
import {studio} from '../sdk.js'

function setup(t){
 const f=makeNativeCarryScene({
  actorFile:new URL('../sample/character-native-field-pro/left-integrated/interaction-actions.spriteforge',import.meta.url),
  proofFile:new URL('../sample/character-native-field-pro/left-integrated/proof.json',import.meta.url)
 })
 t.after(()=>f.close())
 const cell=[3,4], art=createFieldArt({go:f.go,get:f.get,e:f.e,mapId:f.original.mapId,cells:[cell]})[0]
 const base={...f.original,spawn:cell,player:{...f.base.player}}
 const field={...base,player:{...base.player,field:{mode:'down-left-right',cells:[cell],dugAssetId:art.dugAssetId,wetAssetId:art.wetAssetId}}}
 return {...f,field,base,art}
}
const byteImage=b=>decode(Buffer.from(b))
const unpack=b=>unzipSync(Buffer.from(b,'base64'))
const readManifest=(files,target)=>JSON.parse(Buffer.from(files[(target==='godot'?'':'assets/')+'scene.json']))
// Independent oracle: isolate every visible layer in paint order, overwrite
// ownership on alpha, compare actual rendered RGBA, derive lower occupied row.
function bottomOwned(e,a,index,layerName){
 const target=a.layers.find(l=>l.name===layerName),frame=a.frames[index]
 assert.ok(target)
 const ownership=new Int16Array(1024).fill(-1),rgba=Buffer.alloc(4096)
 for(const lid of frame.layerOrder??a.layers.map(l=>l.id)){
  const li=a.layers.findIndex(l=>l.id===lid),l=a.layers[li]
  if(!l.visible||!l.opacity||frame.overrides?.[lid]?.opacity===0)continue
  const im=e.store.render(a,index,lid)
  for(let i=0;i<1024;i++)if(im.data[i*4+3]){
   assert.equal(im.data[i*4+3],255);ownership[i]=li;Buffer.from(im.data.subarray(i*4,i*4+4)).copy(rgba,i*4)
  }
 }
 assert.deepEqual(rgba,e.store.render(a,index).data)
 const positions=Array.from(ownership.keys()).filter(i=>ownership[i]===a.layers.indexOf(target))
 assert.ok(positions.length)
 const bottom=Math.floor(positions.at(-1)/32)
 return positions.filter(i=>Math.floor(i/32)===bottom).map(i=>[i%32-16,bottom-28])
}
test('native left contacts from actual authored pixels, scoped manifests and exact legacy mode compatibility',t=>{
 const f=setup(t),{field}=f
 const old=structuredClone(field);old.player.field.mode='down-right'
 assert.equal(f.go('scene.stage.preview',{scene:field}).data,f.go('scene.stage.preview',{scene:f.base}).data)
 const g=unpack(f.go('scene.stage.export',{scene:field,target:'godot'}).data)
 const p=unpack(f.go('scene.stage.export',{scene:field,target:'phaser'}).data)
 const oldFiles=unpack(f.go('scene.stage.export',{scene:old,target:'godot'}).data)
 const m=readManifest(g,'godot'),legacy=readManifest(oldFiles,'godot')
 assert.deepEqual(m,readManifest(p,'phaser'))
 assert.deepEqual(Object.keys(m.player.field.views).sort(),['down','left','right'])
 assert.deepEqual(Object.keys(legacy.player.field.views).sort(),['down','right'])
 for(const direction of ['down','right']){
  assert.deepEqual(m.player.field.views[direction],legacy.player.field.views[direction])
  assert.deepEqual(Object.keys(m.player.views[direction]),Object.keys(legacy.player.views[direction]))
  for(const tag of Object.keys(legacy.player.views[direction])){
   const actual=m.player.views[direction][tag],previous=legacy.player.views[direction][tag]
   assert.equal(actual.length,previous.length)
   for(const [i,{image,...meta}] of actual.entries()){
    const {image:oldImage,...oldMeta}=previous[i]
    assert.deepEqual(meta,oldMeta)
    assert.deepEqual(g[image],oldFiles[oldImage])
   }
  }
 }
 const left=f.get(f.group.left)
 for(const [tag,event,layerName,n] of [['dig','dig_ground','Soil contact cue',1],['water','pour','Water drops',3]]){
  const clip=left.clips.find(c=>c.tag===tag);assert.ok(clip);assert.equal(clip.direction,'left');assert.equal(clip.loop,false)
  const eventPos=clip.order.findIndex(i=>left.frames[i].event===event)
  assert.equal(eventPos,3)
  const contact=clip.order.slice(eventPos,eventPos+n).flatMap(i=>bottomOwned(f.e,left,i,layerName))
  const points=[...new Map(contact.map(x=>[x.join(),x])).values()].sort((a,b)=>a[1]-b[1]||a[0]-b[0])
  assert.ok(points.length&&points.every(([dx,dy])=>dx<0&&dy>=0))
  assert.deepEqual(m.player.field.views.left[tag],points)
  const frames=m.player.views.left['field-'+tag]
  assert.deepEqual(frames.flatMap((x,i)=>x.event?[[i,x.event]]:[]),[[eventPos,event]])
  assert.equal(frames.length,clip.order.length)
  assert.equal(legacy.player.views.left['field-'+tag],undefined)
  for(const [i,entry] of frames.entries()){
   assert.deepEqual(byteImage(g[entry.image]),f.e.store.render(left,clip.order[i]))
   assert.deepEqual(g[entry.image],p['assets/'+entry.image])
   assert.equal(entry.ms??entry.duration,left.frames[clip.order[i]].duration)
  }
 }
 for(const d of ['up','up-left','up-right','down-left','down-right'])assert.equal(m.player.views[d]['field-dig'],undefined)
 f.assertSourceUnchanged()
})

test('three-facing scene selection reopens exactly over SDK and lean MCP response; malformed mode, left clip/event and field state fail closed',async t=>{
 const f=setup(t),saved=f.go('scene.stage.save',{scene:f.field,name:'Native three-direction independent QA scene'}),original=f.go('scene.stage.preview',{assetId:saved.assetId})
 const selected=f.raw('project.export_file',{assetIds:[saved.assetId]})
 assert.ok(selected.ok,selected.error?.message)
 const lean=leanMcpResponse(selected)
 assert.deepEqual(lean.structured.result.data,selected.result.data)
 assert.deepEqual(lean.structured.result.selection,selected.result.selection)
 const archive=JSON.parse(Buffer.from(selected.result.data,'base64'))
 const retained=selected.result.selection.retainedAssetIds
 for(const id of [saved.assetId,...Object.values(f.group),f.art.dugAssetId,f.art.wetAssetId,f.field.mapId])assert.ok(retained.includes(id))
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const dest=(await app.call('project.import_file',{data:selected.result.data})).result.id
 assert.deepEqual((await app.call('scene.stage.preview',{projectId:dest,assetId:saved.assetId})).result,original)
 const {p,row}=f.e.store.load(f.projectId),before=JSON.stringify(p),version=f.raw('workspace.inspect').version
 const mutations=[
  s=>s.player.field.mode='left-only',
  s=>s.player.field.cells.push(s.player.field.cells[0]),
  s=>s.player.field.dugAssetId=s.player.field.wetAssetId,
  s=>s.blocked.push(s.player.field.cells[0]),
  s=>s.player.field.cells=[[0,0]],
 ]
 for(const mutate of mutations){const scene=structuredClone(f.field);mutate(scene);assert.equal(f.raw('scene.stage.save',{scene}).ok,false)}
 assert.equal(f.raw('workspace.inspect').version,version)
 assert.equal(JSON.stringify(f.e.store.load(f.projectId).p),before)
 const invalid=[
  a=>{const l=a.project.assets[f.group.left],clip=l.clips.find(c=>c.tag==='dig');delete l.frames[clip.order[3]].event},
  a=>{const l=a.project.assets[f.group.left],clip=l.clips.find(c=>c.tag==='water');clip.direction='right'},
  a=>{const l=a.project.assets[f.group.left],clip=l.clips.find(c=>c.tag==='dig');clip.loop=true},
  a=>{const l=a.project.assets[f.group.left],clip=l.clips.find(c=>c.tag==='water');l.frames[clip.order[0]].event='pour'},
  a=>{const s=a.project.assets[saved.assetId];s.references=s.references.filter(x=>x!==f.group.left)},
  a=>{const s=a.project.assets[saved.assetId];s.sceneStage.player.field.mode='eight'},
 ]
 for(const mutate of invalid){
  const a=structuredClone(archive);mutate(a)
  const r=f.e.call('project.import_file',{data:Buffer.from(JSON.stringify(a)).toString('base64')})
  assert.equal(r.ok,false,'corrupt three-direction archive accepted')
 }
 assert.equal(f.raw('workspace.inspect').version,version)
 assert.equal(JSON.stringify(f.e.store.load(f.projectId).p),before)
 f.assertSourceUnchanged()
})
