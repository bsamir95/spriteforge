import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bitmap,color,decode,get,png,set } from '../core/raster.js'

// Deterministic geometry/property checks, distinct from the authored-image holdouts.
const dim=28, k=dim-1, choose='reference_part.preview', commit='reference_part.select'
const poses=[
  ([x,y])=>[x,y],([x,y])=>[k-y,x],([x,y])=>[k-x,k-y],([x,y])=>[y,k-x],
  ([x,y])=>[k-x,y],([x,y])=>[y,x],([x,y])=>[x,k-y],([x,y])=>[k-y,k-x],
]
const palette=['#9e462f','#c86144','#e68466'].map(color), alternate=color('#2d7e8b')
function checkCase(pose,variant) {
  const isDiagonal=variant%2===1, offset=(variant%4)-1,
    edge=isDiagonal?25+offset:13+offset
  const art=bitmap(dim,dim), target=bitmap(dim,dim)
  for(let y=4;y<24;y++)for(let x=4;x<24;x++){
    const native=pose([x,y])
    set(art,...native,palette[(x*3+y+variant)%palette.length])
    const side=isDiagonal?x+y:x
    if(side<edge)set(target,...native,[255,255,255,255])
  }
  // Unrelated colors and an isolated same-family patch cannot bridge into the fill.
  set(art,...pose([2,2]),alternate)
  set(art,...pose([2,3]),palette[0])
  const [x,y]=pose([7,8]),exclude=pose([21,19])
  const line0=isDiagonal?[[3,edge-3],[edge-3,3]]:[[edge,3],[edge,24]]
  const short0=isDiagonal?[[7,edge-7],[edge-7,7]]:[[edge,7],[edge,20]]
  const boundary=line0.map(pose), short=short0.map(pose)
  const engine=new Engine(':memory:')
  try{
    const call=(tool,args={})=>{
      const r=engine.call(tool,args)
      assert.ok(r.ok,r.error?.message);return r
    }
    const {assetId,asset}=call('image.import',{name:'Synthetic near-identical join',png:png(art).toString('base64')}).result
    const layerId=asset.layers[0].id, args={assetId,layerId,x,y,exclude}
    const original=call('render.preview',{assetId}).result.data
    const reject=patch=>{
      const r=call(choose,{...args,...patch})
      assert.equal(r.result.status,'abstain',JSON.stringify(r.result.candidate))
      assert.equal(r.result.reason,'excluded-reachable')
      assert.equal(r.result.mask,undefined)
      const invalid=engine.call(commit,{...args,...patch,expectedVersion:r.version,fingerprint:r.result.fingerprint})
      assert.equal(invalid.ok,false)
      assert.equal(call('workspace.inspect').version,r.version)
    }
    reject({});reject({boundary:short})
    const pinned={...args,boundary}, r=call(choose,pinned)
    assert.equal(r.result.status,'candidate',r.result.reason)
    assert.deepEqual(decode(Buffer.from(r.result.mask,'base64')).data,target.data)
    assert.equal(call('workspace.inspect').version,r.version)
    const changed=engine.call(commit,{...pinned,boundary:short,expectedVersion:r.version,fingerprint:r.result.fingerprint})
    assert.equal(changed.error?.code,'CONFLICT')
    const saved=call(commit,{...pinned,expectedVersion:r.version,fingerprint:r.result.fingerprint})
    assert.equal(saved.version,r.version+1)
    assert.equal(call('render.preview',{assetId,selection:true}).result.data,r.result.mask)
    assert.equal(call('render.preview',{assetId}).result.data,original)
    call('history.undo')
    assert.equal(call('workspace.inspect').result.assets.find(a=>a.id===assetId).hasSelection,false)
  }finally{engine.store.db.close()}
}
for(let i=0;i<poses.length;i++)for(let variant=0;variant<8;variant++){
  try{checkCase(poses[i],variant)}
  catch(error){throw new Error('Orientation '+i+', variant '+variant+': '+error.message,{cause:error})}
}

// Exercise maximum supported raster and the single-pixel bypass at the end.
const large=new Engine(':memory:')
try{
  const art=bitmap(256,256),c=palette[1]
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)set(art,x,y,c)
  const call=(tool,args)=>{
    const r=large.call(tool,args);assert.ok(r.ok,r.error?.message);return r
  }
  const {assetId,asset}=call('image.import',{name:'Maximum canvas edge gap',png:png(art).toString('base64')}).result
  const args={assetId,layerId:asset.layers[0].id,x:40,y:120,exclude:[200,120]}
  const open=call(choose,{...args,boundary:[[128,1],[128,255]]})
  assert.equal(open.result.reason,'excluded-reachable')
  const closed=call(choose,{...args,boundary:[[128,0],[128,255]]})
  assert.equal(closed.result.status,'candidate',closed.result.reason)
  assert.equal(closed.result.candidate.pixels,32768)
  assert.equal(open.version,closed.version)
  assert.equal(call('workspace.inspect',{}).version,closed.version)
}finally{large.store.db.close()}
console.log('64 transforms/seams: 128 open or missing barriers refused; 64 exact guided masks, no image changes, consistent pinning and Undo. Max 256² canvas: one-pixel bypass refused, closed line isolates exactly 32,768 pixels.')
