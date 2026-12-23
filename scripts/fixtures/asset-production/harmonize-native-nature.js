import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const input=process.argv[2],out=resolve(process.argv[3]??'output/pilot20-nature');mkdirSync(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.import_file',{data:readFileSync(input).toString('base64')})).result.id
const call=(tool,args={})=>app.call(tool,{projectId,...args}),go=(tool,args={})=>call(tool,args).then(r=>r.result)
const assets=(await go('workspace.inspect')).assets
const targets=assets.filter(a=>['Meadow broadleaf','Twin-stem alder','Wind-bent alder','Wind-swept alder','Dwarf juniper','Low woodland bush'].includes(a.name))
const gentle=process.argv.includes('--balanced')
const foliageRamp=gentle?{'28483d':'355343','3e6548':'456748','58804d':'60824f','79a15a':'7d9b5a','a9bc72':'a5b56f'}:{'28483d':'405642','3e6548':'4b6749','58804d':'648451','79a15a':'849c61','a9bc72':'a9b576'}
const barkRamp={'342a32':gentle?'514035':'5a473d','503c42':'624b3f','694936':'725740','896047':'947252','b47b52':'b18a63','d9a36a':'d2a578','eac58a':'e7c59a'}
const hex=(b,i)=>b.subarray(i,i+3).toString('hex')
const raw=(s)=>decode(Buffer.from(s,'base64'))
const proof=[]
for(const source of targets){
 const original=(await go('render.preview',{assetId:source.id})).data
 const before=raw(original),{asset:copy}=await go('asset.duplicate',{assetId:source.id,name:source.name+' · harmonized'})
 const assetId=copy.id
 const initial=(await go('asset.inspect',{assetId})).asset
 const changed=[]
 for(const layer of initial.layers){
  if(/shadow|shade$|contact/i.test(layer.name)&&!/(canopy|foliage|crown)/i.test(layer.name))continue
  const role=/(trunk|bark|stem|branch|root|woody)/i.test(layer.name)?'bark':'foliage'
  const im=raw((await go('render.preview',{assetId,layerId:layer.id})).data),{w,h,data}=im, colors=Array(w*h).fill(null)
  const isOuter=(i)=>{const x=i%w,y=Math.floor(i/w),b=before.data;return b[i*4+3]!==0&&(x===0||y===0||x===w-1||y===h-1||[i-1,i+1,i-w,i+w].some(j=>b[j*4+3]===0))}
  for(let i=0;i<w*h;i++){
   const at=i*4;if(data[at+3]!==255)continue
   const c=hex(data,at)
   let target=role==='bark'?barkRamp[c]:foliageRamp[c]
   if(role==='foliage'&&c==='342a32')target=isOuter(i)?(gentle?'37483b':'3d5141'):'3a4c3c'
   if(role==='foliage'&&c==='503c42')target='465846'
   // Tiny isolated high leaf details softened only in actual detail plane.
   if(role==='foliage'&&c==='a9bc72'&&/(detail|clusters|needles)/i.test(layer.name)){
    const x=i%w,y=Math.floor(i/w),neighbors=[...(x>0?[i-1]:[]),...(x<w-1?[i+1]:[]),...(y>0?[i-w]:[]),...(y<h-1?[i+w]:[])]
    if(neighbors.every(j=>data[j*4+3]===0||hex(data,j*4)!==c))target='91a16c'
   }
   if(target&&target!==c)colors[i]='#'+target
  }
  const runs=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;){const color=colors[y*w+x];if(!color){x++;continue}const begin=x;while(x<w&&colors[y*w+x]===color)x++;runs.push({x:begin,y,length:x-begin,color})}
  if(!runs.length)continue
  const r=await go('draw.pixel_runs',{assetId,layerId:layer.id,runs})
  changed.push({layer:layer.name,role,runs:r.runs,pixels:r.changedPixels})
 }
 const after=(await go('render.preview',{assetId})).data,afterR=raw(after);let visibleDiff=0
 for(let i=0;i<before.data.length;i+=4){assert.equal(before.data[i+3],afterR.data[i+3]);if(!before.data.subarray(i,i+4).equals(afterR.data.subarray(i,i+4)))visibleDiff++}
 assert.equal((await go('render.preview',{assetId:source.id})).data,original)
 const final=(await go('asset.inspect',{assetId})).asset
 for(const k of ['width','height','pivot','anchor','collision','pixelScale','worldScale'])assert.deepEqual(final[k],source[k])
 const key=source.name.toLowerCase().replace(/[^a-z]+/g,'-').replace(/-$/,'')
 writeFileSync(join(out,key+'-before.png'),Buffer.from(original,'base64'))
 writeFileSync(join(out,key+'-after.png'),Buffer.from(after,'base64'))
 writeFileSync(join(out,key+'.sfasset.zip'),Buffer.from((await go('editable_asset.export',{assetId})).data,'base64'))
 proof.push({name:source.name,sourceId:source.id,replacementId:assetId,key,width:source.width,height:source.height,pivot:source.pivot,anchor:source.anchor,collision:source.collision??null,visibleDiff,changed,alphaExact:true,sourceExact:true})
 console.log(key,visibleDiff,changed)
}
writeFileSync(join(out,'proof.json'),JSON.stringify({projectId,foliageRamp,barkRamp,assets:proof},null,2));app.close()
