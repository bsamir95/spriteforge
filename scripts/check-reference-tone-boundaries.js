import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {studio} from '../sdk.js'
import {bitmap,color,decode,get,png,set} from '../core/raster.js'

const out=process.argv[2]
const sdk=studio({database:':memory:'})
try{
  const {id:projectId}=(await sdk.call('project.create',{name:'Material edge QA: stamp kiosk'})).result
  const call=(tool,args={})=>sdk.call(tool,{projectId,...args})
  const {asset}= (await call('asset.create',{name:'Stamp kiosk',width:32,height:32})).result
  const assetId=asset.id, layerId=asset.layers[0].id
  const coords={assetId,layerId}, trim='#716581', border='#202635'
  const source=['#284355','#436c7e','#87b2bb']
  const risky=['#382441',trim,'#c8afc9']
  const safe=['#382441','#52395d','#c8afc9']
  // Native drawing and flattening mimic an external-style PNG import.
  for(const [x,y,w,h,ink] of [
    [6,5,20,23,border],[8,4,16,1,border],[7,6,18,3,source[0]],
    [8,6,14,1,source[2]],[8,9,4,17,source[1]],[12,9,2,17,trim],
    [14,9,10,17,'#403744'],[16,12,6,3,border],[17,13,4,1,'#d2a069'],
    [15,20,3,1,border],[17,23,4,1,'#988599'],[8,26,4,1,trim],
  ])await call('draw.stroke',{...coords,kind:'rectangle',filled:true,points:[[x,y],[x+w-1,y+h-1]],color:ink})
  const native=(await call('render.preview',{assetId})).result.data
  const raster=(await call('image.import',{name:'Flattened stamp kiosk',png:native})).result.asset
  const props={assetId:raster.id,layerId:raster.layers[0].id}
  const select=(x,y,width,height)=>call('selection.create_mask',{assetId:raster.id,mode:'rectangle',x,y,width,height})
  await select(12,9,2,17);await call('protected_regions.save',{assetId:raster.id,name:'Keep steel hinge strip'})
  await select(7,6,17,20)
  const baseVersion=(await call('workspace.inspect')).version
  const args=tones=>({...props,sourceColors:source,recipe:{format:'spriteforge-material-ramp',version:1,name:'Night-work paint',tones}})
  const preview=async tones=>{const r=await call('material_ramp.preview',args(tones));assert(r.ok,r.error?.message);return r}
  const warning=await preview(risky),fix=await preview(safe)
  assert.equal(warning.version,baseVersion);assert.equal(fix.version,baseVersion)
  assert.equal((await call('workspace.inspect')).version,baseVersion)
  assert.equal(warning.result.before,native)
  assert.equal(fix.result.before,native)
  assert.equal(fix.result.mergedEdges,undefined)
  const expected=new Set([...Array.from({length:17},(_,i)=>JSON.stringify([[11,9+i],[12,9+i]])),...Array.from({length:4},(_,i)=>JSON.stringify([[8+i,25],[8+i,26]]))])
  const info=warning.result.mergedEdges
  assert.equal(info.count,21);assert.equal(info.samples.length,12);assert.equal(info.omitted,9)
  for(const {a,b} of info.samples)assert(expected.has(JSON.stringify([a,b])))
  const read=d=>decode(Buffer.from(d,'base64'))
  const before=read(native),after=read(warning.result.after),fixed=read(fix.result.after)
  const reference=new Set()
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const old=get(before,x,y),result=get(after,x,y)
    assert.equal(old[3],result[3])
    if(!old[3]||x>=12&&x<=13&&y>=9&&y<=25||y===26)assert.deepEqual(result,old)
    for(const [u,v] of [[x+1,y],[x,y+1]]){
      const that=get(before,u,v),end=get(after,u,v)
      if(old[3]===255&&that[3]===255&&old.join()!=that.join()&&result.join()===end.join())reference.add(JSON.stringify([[x,y],[u,v]]))
    }
  }
  assert.deepEqual(reference,expected)
  // Warning is not a gate: commit the reviewed warning and prove exact persisted bytes.
  const saved=await call('material_ramp.apply',{...args(risky),expectedVersion:warning.version,fingerprint:warning.result.fingerprint})
  assert(saved.ok,saved.error?.message)
  assert.equal(saved.version,baseVersion+1)
  assert.equal((await call('render.preview',{assetId:saved.result.assetId})).result.data,warning.result.after)
  assert.equal((await call('render.preview',{assetId:raster.id})).result.data,native)
  await call('history.undo')
  await assert.rejects(call('asset.inspect',{assetId:saved.result.assetId}), e=>e.code==='NOT_FOUND')
  const proof={warning:info,correctedWarning:null,nonblockingCopyExact:true,sourceUnchanged:true,confirmedPixelCounts:{protectedNeighborEdges:17,outsideSelectionEdges:4}}
  console.log(JSON.stringify(proof))
  if(out){
    mkdirSync(out,{recursive:true})
    const board=bitmap(112*6,38*6),bg=color('#e7dfd9')
    for(let y=0;y<board.h;y++)for(let x=0;x<board.w;x++){
      const X=Math.floor(x/6),Y=Math.floor(y/6),k=Math.floor((X-2)/36),u=(X-2)%36-2,v=Y-3
      const pixel=k>=0&&k<3?get([before,after,fixed][k],u,v):bg
      set(board,x,y,pixel[3]?pixel:bg)
    }
    for(const [name,b] of [['original',before],['merged-boundary',after],['adjusted-ramp',fixed],['comparison-6x',board]])writeFileSync(join(out,name+'.png'),png(b))
    writeFileSync(join(out,'report.json'),JSON.stringify(proof,null,2)+'\n')
  }
}finally{sdk.close()}
