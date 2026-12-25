import {readFileSync} from 'node:fs'
import {decode,bitmap,get,set,png} from '../../core/raster.js'
export const fixtures=[
 {name:'lily-flower',file:'wetland/lily-flower',point:[8,2]},
 {name:'cattail-reeds',file:'wetland/cattail-reeds',point:[7,2]},
 {name:'anvil-tongs',file:'architecture/anvil-tongs',point:[8,2]},
 {name:'greenhouse',file:'architecture/greenhouse',point:[20,2]},
]
export async function harmonicFixture(app,spec,{corrupt=true,tie=false}={}){
 const archive=readFileSync('sample/blank-asset-benchmark/'+spec.file+'.sfasset.zip')
 const data=archive.toString('base64'),p=await app.call('editable_asset.preview',{data})
 const a=(await app.call('editable_asset.restore',{data,expectedVersion:p.version,fingerprint:p.result.fingerprint})).result.assetId
 const sourceData=(await app.call('render.preview',{assetId:a})).result.data
 const raw=decode(Buffer.from(sourceData,'base64'))
 let x0=raw.w,y0=raw.h,x1=0,y1=0
 for(let y=0;y<raw.h;y++)for(let x=0;x<raw.w;x++)if(get(raw,x,y)[3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 const native=bitmap(x1-x0+1,y1-y0+1)
 for(let y=0;y<native.h;y++)for(let x=0;x<native.w;x++)set(native,x,y,get(raw,x+x0,y+y0))
 const input=bitmap(native.w*4+5,native.h*4+7)
 for(let y=0;y<native.h*4;y++)for(let x=0;x<native.w*4;x++)set(input,x+1,y+3,get(native,x>>2,y>>2))
 const [x,y]=spec.point,from=get(native,x,y),to=get(native,x+1,y)
 if(from[3]!==255||to[3]!==255||from.join()===to.join())throw Error('Fixture ground truth changed')
 if(corrupt)for(let v=0;v<(tie?4:2);v++)for(let u=0;u<2;u++)set(input,x*4+1+u,y*4+3+v,to)
 return {a,sourceData,native,input,data:png(input).toString('base64'),crop:{x:x0,y:y0,width:native.w,height:native.h},point:[x,y],from,to}
}
