import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {fixtures,palette} from './fixtures.mjs'
const out=process.argv[2]??'sample/pro-reference-intelligence-h/grid'
mkdirSync(out,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:'),results=[]
const invoke=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const write=(name,b)=>writeFileSync(join(out,name),png(b))
try{
 invoke('style.update',{patch:{palette,locked:true}})
 for(const f of fixtures()){
  const data=png(f.source).toString('base64'),original=e.store.load('woodland')
  write(f.name+'-source.png',f.source)
  const legacy=invoke('pixel_refinement.grid_inspect',{data}),r=invoke('pixel_refinement.grid_inspect',{data,includeRectangular:true})
  assert.equal(legacy.result.status,'abstain')
  assert.deepEqual(e.store.load('woodland'),original)
  if(!f.native){
   assert.equal(r.result.status,'abstain');results.push({name:f.name,legacy:legacy.result.status,rectangular:r.result.status,sourceSha256:hash(png(f.source))});continue
  }
  const candidate=r.result.candidates.find(c=>c.scale===f.scale[0]&&c.scaleY===f.scale[1])
  assert.ok(candidate)
  const p=invoke('pixel_refinement.grid_preview',{data,candidate,expectedVersion:r.version})
  assert.deepEqual(decode(Buffer.from(p.result.data,'base64')),f.native);assert.equal(p.result.outsideProjectPalettePixels,0)
  const prep=invoke('reference.prepare_preview',{data,width:f.native.w,height:f.native.h,padding:0})
  const legacyImage=decode(Buffer.from(prep.result.data,'base64'))
  assert.notDeepEqual(legacyImage.data,f.native.data)
  assert.deepEqual(e.store.load('woodland'),original)
  const saved=invoke('pixel_refinement.grid_create_copy',{data,candidate,expectedVersion:r.version,fingerprint:p.result.fingerprint,name:'Native '+f.name})
  assert.equal(saved.version,r.version+1);assert.equal(saved.result.asset.pixelScale,1)
  assert.equal(invoke('render.preview',{assetId:saved.result.assetId}).result.data,p.result.data)
  const reopened=invoke('project.import_file',{data:invoke('project.export_file').result.data}).result.id
  assert.equal(invoke('render.preview',{projectId:reopened,assetId:saved.result.assetId}).result.data,p.result.data)
  invoke('history.undo'); assert.deepEqual(e.store.load('woodland').p,original.p)
  const recovered=decode(Buffer.from(p.result.data,'base64'))
  write(f.name+'-truth.png',f.native);write(f.name+'-legacy-prepare.png',legacyImage);write(f.name+'-recovered.png',recovered)
  const board=bitmap(f.native.w*3+12,f.native.h)
  blit(board,legacyImage,0,0);blit(board,recovered,f.native.w+6,0);blit(board,f.native,2*(f.native.w+6),0)
  write(f.name+'-1x.png',board);write(f.name+'-4x.png',resize(board,board.w*4,board.h*4))
  const roundtrip=bitmap(f.source.w,f.source.h);blit(roundtrip,resize(recovered,candidate.crop.width,candidate.crop.height),candidate.crop.x,candidate.crop.y)
  assert.deepEqual(roundtrip.data,f.source.data)
  results.push({name:f.name,input:[f.source.w,f.source.h],native:[f.native.w,f.native.h],legacy:legacy.result.status,legacyPreparedBounds:bounds(legacyImage),candidate,rgbAlphaExact:true,sourceSha256:hash(png(f.source)),nativeSha256:hash(f.native.data),legacyChangedPixels:Array.from({length:f.native.w*f.native.h},(_,i)=>i).filter(i=>legacyImage.data.readUInt32BE(i*4)!==f.native.data.readUInt32BE(i*4)).length,styleUnchanged:true,portableReopenExact:true,oneUndo:true})
 }
}finally{e.store.db.close()}
writeFileSync(join(out,'proof.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results,null,2))
