import assert from 'node:assert/strict'
import {studio} from '../../../sdk.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {decode} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const dir=new URL('./',import.meta.url),read=n=>readFileSync(new URL(n,dir)),put=(n,v)=>writeFileSync(new URL(n,dir),v),sha=b=>createHash('sha256').update(b).digest('hex')
const source=read('worker-motion.spriteforge'),proof=JSON.parse(read('proof.json')),app=studio({database:':memory:'})
const dirs=['down','up','right','left']
try{
 const projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const go=async(t,a={})=>(await app.call(t,{projectId,...a})).result
 const colors=new Set(Object.values(proof.palette).map(s=>s.slice(1))),used=new Set
 const before=Object.fromEntries(await Promise.all(dirs.map(async d=>[d,(await go('asset.inspect',{assetId:proof.sourceIds[d]})).asset])))
 let frames=0,rgba=0,cels=0
 const visibleSoles=[],summary={}
 for(const d of dirs){
  const a=(await go('asset.inspect',{assetId:proof.group[d]})).asset
  assert.equal(a.layers.length,18)
  assert.equal(a.skeleton.bindings.length,18)
  assert.deepEqual(a.anchor,[.5,29/32])
  const v=proof.visibility[d],bootMin=Math.min(...v.map(r=>r.visible['Far boot']+r.visible['Near boot']))
  const zeroBothThighs=v.filter(r=>!r.visible['Far thigh']&&!r.visible['Near thigh']).length
  const zeroOneBoot=v.filter(r=>!r.visible['Far boot']||!r.visible['Near boot']).length
  const zeroWaterBag=v.filter(r=>r.tag==='water'&&!r.visible.Backpack).length
  assert.equal(zeroBothThighs,0);assert.equal(zeroOneBoot,0);assert.equal(zeroWaterBag,0)
  for(const [i,f]of a.frames.entries()){
   const image=Buffer.from((await go('render.preview',{assetId:a.id,frame:i})).data,'base64')
   assert.equal(sha(image),proof.reports[d].frames.find(x=>x.frame===i).hash)
   const im=decode(image);frames++
   for(let p=0;p<im.data.length;p+=4){
    assert.ok([0,255].includes(im.data[p+3]))
    if(im.data[p+3]){const c=im.data.subarray(p,p+3).toString('hex');assert.ok(colors.has(c));used.add(c);rgba++}
   }
   const actual=v.find(r=>r.frame===i);assert.equal(actual.tag,f.tag);cels+=actual.celOverrides
   assert.equal(f.ikTargets?Object.keys(f.ikTargets).length:0,0)
   if(f.tag==='water')assert.ok(actual.visible['Watering can']>0);else assert.equal(actual.visible['Watering can'],0)
  }
  for(const c of proof.contactsByView[d].after){
   const rows=v.filter(r=>r.tag===c.tag),leg=c.boneId.split('-')[0]
   let elapsed=0,first=null,worst=0
   for(let i=c.start;i<=c.end;i++){
    const point=rows[i].sole[leg];assert.ok(point)
    const current=[point.x+c.velocity[0]*elapsed/1000,point.y+c.velocity[1]*elapsed/1000]
    first??=current;worst=Math.max(worst,Math.hypot(current[0]-first[0],current[1]-first[1]))
    elapsed+=a.frames[rows[i].frame].duration
   }
   visibleSoles.push({direction:d,tag:c.tag,bone:c.boneId,start:c.start,end:c.end,maxDrift:worst})
   if(c.tag==='walk')assert.ok(worst<=.5)
  }
  summary[d]={frames:a.frames.length,bootMin,zeroBothThighs,zeroOneBoot,zeroWaterBag,waterCanMin:Math.min(...v.filter(x=>x.tag==='water').map(r=>r.visible['Watering can'])),waterBackpackMin:Math.min(...v.filter(x=>x.tag==='water').map(r=>r.visible.Backpack))}
 }
 // Native cel editor is still writable: a one-pixel deliberate change on a
 // duplicate rig frame, followed by Undo, restores the exact original image.
 const a=(await go('asset.inspect',{assetId:proof.duplicate.down})).asset,index=4,layerId=a.layers.find(l=>l.name==='Near boot').id
 const original=Buffer.from((await go('render.preview',{assetId:a.id,frame:index})).data,'base64')
 await go('draw.stroke',{assetId:a.id,layerId,frame:index,kind:'pencil',points:[[19,28]],color:'#e0b969'})
 const changed=Buffer.from((await go('render.preview',{assetId:a.id,frame:index})).data,'base64')
 assert.notDeepEqual(changed,original)
 await go('history.undo')
 assert.deepEqual(Buffer.from((await go('render.preview',{assetId:a.id,frame:index})).data,'base64'),original)
 for(const d of dirs)assert.deepEqual((await go('asset.inspect',{assetId:proof.sourceIds[d]})).asset,before[d])
 for(const [d,tag]of [['down','walk'],['right','walk'],['right','water']])for(const scale of [1,4]){
  const r=await go('export.asset',{assetId:proof.group[d],tag,format:'gif',scale});put(d+'-'+tag+'-'+scale+'x.gif',Buffer.from(r.data,'base64'))
 }
 assert.equal(sha(read('worker-motion.spriteforge')),sha(source))
 put('review.json',JSON.stringify({sourceSha256:sha(source),frames,rgbaVisiblePixels:rgba,usedPaletteColors:used.size,nativeCelOverrides:cels,sourceProtected:true,manualCelEditUndoExact:true,summary,visibleSoleWorldContact:visibleSoles,maxWalkSoleDrift:Math.max(...visibleSoles.filter(x=>x.tag==='walk').map(x=>x.maxDrift)),maxRunSoleDrift:Math.max(...visibleSoles.filter(x=>x.tag==='run').map(x=>x.maxDrift)),limitation:'Projected FK native pose art preserves inspectable editable joints and cels, not rigid IK biomechanics. Foot contact measured only at authored frame starts; subframe interpolation is not implied. Water pose and spout angle edited; no simulated liquid effects. Visual assessment required.'},null,2))
 console.log({frames,cels,summary,walkDrift:Math.max(...visibleSoles.filter(x=>x.tag==='walk').map(x=>x.maxDrift))})
}finally{app.close()}
