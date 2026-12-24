import assert from 'node:assert/strict'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const dir=new URL('./',import.meta.url),read=name=>readFileSync(new URL(name,dir)),put=(name,data)=>writeFileSync(new URL(name,dir),data)
const source=read('worker-motion.spriteforge'),proof=JSON.parse(read('proof.json')),app=studio({database:':memory:'})
const allowed=new Set(Object.values(proof.palette).map(s=>s.slice(1)))
const hash=buf=>createHash('sha256').update(buf).digest('hex')
try{
 const projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await call(tool,args)).result
 const inspect=async(assetId)=>(await go('asset.inspect',{assetId})).asset
 const render=async(assetId,frame=0,layerId)=>Buffer.from((await go('render.preview',{assetId,frame,...(layerId?{layerId}:{})})).data,'base64')
 const directions=['down','up','right','left']
 const masters=Object.fromEntries(await Promise.all(directions.map(async d=>[d,await inspect(proof.group[d])])))
 const layers=['Tunic','Near upper sleeve','Far upper sleeve','Near forearm','Far forearm']
 const mapping=[['#28483d','#503c42'],['#3e6548','#633e49'],['#58804d','#94534d'],['#79a15a','#bd7459']].map(([from,to])=>({from,to}))
 assert.ok(mapping.every(({to})=>allowed.has(to.slice(1))))
 const recipe={assetId:proof.group.down,name:'Orchard worker',tag:'walk',position:1,palettes:[{name:'Terracotta coat',layers,mapping}],equipment:[{name:'Satchel retained',layers:[{name:'Backpack',visible:masters.down.layers.find(l=>l.name==='Backpack').visible}]}]}
 const preview=await call('character.preview_variants',recipe)
 for(const d of directions)assert.deepEqual(await inspect(proof.group[d]),masters[d])
 const saved=await call('character.create_variants',{...recipe,expectedVersion:preview.version,reviewToken:preview.result.reviewToken})
 const members=saved.result.items[0].directionSet.members
 const board=bitmap(128,128),comparisons={}
 const map=new Map(mapping.map(({from,to})=>[from.slice(1),Buffer.from(to.slice(1),'hex')]))
 let untouchedLayerFrames=0,remappedLayerFrames=0,changedPixels=0
 for(const [x,d] of directions.entries()){
  const original=masters[d],variant=await inspect(members[d])
  assert.equal(variant.layers.length,original.layers.length)
  assert.deepEqual(variant.anchor,original.anchor)
  assert.deepEqual(variant.pivot,original.pivot)
  assert.deepEqual(variant.skeleton,original.skeleton)
  assert.deepEqual(variant.clips,original.clips)
  const metas=a=>a.frames.map(f=>({...f,overrides:Object.fromEntries(Object.entries(f.overrides??{}).map(([id,{pixels,...rest}])=>[id,rest]).filter(([,rest])=>Object.keys(rest).length))}))
  assert.deepEqual(metas(variant),metas(original))
  const changes=[]
  for(const [i,f] of original.frames.entries()){
   const a=decode(await render(proof.group[d],i)),b=decode(await render(members[d],i))
   let n=0
   for(let j=0;j<a.data.length;j+=4){
    assert.equal(a.data[j+3],b.data[j+3])
    if(b.data[j+3])assert.ok(allowed.has(b.data.subarray(j,j+3).toString('hex')))
    if(!a.data.subarray(j,j+4).equals(b.data.subarray(j,j+4)))n++
   }
   assert.ok(n>0,d+' frame '+i+' unchanged')
   changedPixels+=n;changes.push(n)
   for(const layer of original.layers){
    const part=variant.layers.find(l=>l.name===layer.name)
    assert.ok(part)
    const ar=decode(await render(original.id,i,layer.id)),br=decode(await render(variant.id,i,part.id))
    if(layers.includes(layer.name)){
     for(let p=0;p<ar.data.length;p+=4){
      assert.equal(ar.data[p+3],br.data[p+3])
      const expected=ar.data[p+3]&&map.get(ar.data.subarray(p,p+3).toString('hex'))||ar.data.subarray(p,p+3)
      assert.deepEqual(br.data.subarray(p,p+3),expected)
     }
     remappedLayerFrames++
    }else{
     assert.deepEqual(ar.data,br.data,d+': '+layer.name+' frame '+i)
     untouchedLayerFrames++
    }
   }
  }
  for(const [row,tag] of ['walk','water'].entries()){
   const i=original.frames.findIndex(f=>f.tag===tag)+1
   blit(board,decode(await render(original.id,i)),x*32,row*64)
   blit(board,decode(await render(variant.id,i)),x*32,row*64+32)
  }
  assert.deepEqual(await inspect(original.id),original)
  comparisons[d]={frames:changes.length,changedPixels:changes.reduce((a,b)=>a+b,0)}
 }
 assert.equal(hash(read('worker-motion.spriteforge')),hash(source))
 put('clothing-variant-1x.png',png(board));put('clothing-variant-4x.png',png(resize(board,512,512)))
 put('clothing-variant-proof.json',JSON.stringify({sourceSha256:hash(source),directions,recipe,variantMembers:members,comparisons,changedPixels,untouchedLayerFrames,remappedLayerFrames,validation:saved.result.validation,sourceProtected:true,note:'Rows walk original, walk variant, water original, water variant. Existing palette-only coat edit; accessory and hair unchanged.'},null,2))
 console.log({comparisons,untouchedLayerFrames,remappedLayerFrames,changedPixels})
}finally{app.close()}
