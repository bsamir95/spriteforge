// Diagnostic only; does not modify a proposal or apply anything.
import {studio} from '../../../sdk.js'
import {decode,inPolygon} from '../../../core/raster.js'
import {readFileSync} from 'node:fs'
const out=new URL('.',import.meta.url),read=n=>readFileSync(new URL(n,out)),id='holdout-e'
const truth=JSON.parse(read(id+'.json')),parts=JSON.parse(read('frozen-proposals-v2.json'))[id],src=decode(read(id+'.png'))
const sdk=studio({database:':memory:'}),projectId=(await sdk.call('project.create',{name:'V2 diagnostic'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
try{
 const {asset}=(await run('image.import',{name:id,png:read(id+'.png').toString('base64')})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const masks=[]
 for(const part of parts){
  const mask=Array(56*56).fill(false)
  for(const regionId of part.regionIds??[]){
   const preview=await run('material_regions.preview',root)
   await run('material_regions.select',{...root,regionId,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
   const p=decode(Buffer.from((await run('render.preview',{assetId:asset.id,selection:true})).result.data,'base64'))
   for(let i=0;i<mask.length;i++)if(p.data[i*4+3])mask[i]=true
  }
  for(const g of part.geometry??[])for(let y=0;y<56;y++)for(let x=0;x<56;x++){
   const hit=g.shape==='rect'?x>=g.x&&x<g.x+g.width&&y>=g.y&&y<g.y+g.height:inPolygon(g.points,x+.5,y+.5)
   if(hit)mask[y*56+x]=g.op==='add'
  }
  for(let i=0;i<mask.length;i++)if(!src.data[i*4+3]||truth.owner[i]==='guard')mask[i]=false
  masks.push(mask)
 }
 const overlaps=[]
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
   const pixels=masks[i].map((v,k)=>v&&masks[j][k]?[k%56,Math.floor(k/56)]:null).filter(Boolean)
   if(pixels.length)overlaps.push({parts:[parts[i].name,parts[j].name],pixels})
 }
 console.log(JSON.stringify(overlaps,null,2))
}finally{sdk.close()}
