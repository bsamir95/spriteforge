import {int,z,register} from './registry.js'
import {elevationSchema} from './elevation-pilot.js'
import {waterwaySchema} from './waterway-pilot.js'
import {prepareWaterfall,waterfallFrame,waterfallAtlas,WATER_FRAME_MS} from './elevation-waterfall.js'
import {png} from './raster.js'
import {digest} from './store.js'
import {zip,jsonFile} from './pack.js'
export const waterfallExample={
 elevation:{version:1,heights:['00000','01110','00000','00000','00000'],rise:24,seed:81,ramps:[]},
 water:{width:160,height:160,seed:81,rivers:[[[80,43,20],[80,63,20],[80,83,20]]],lakes:[]},
 upperCell:[2,1]
}
const schema=z.strictObject({elevation:elevationSchema,water:waterwaySchema,upperCell:z.tuple([int(0,31),int(0,31)])})
const fields={recipe:schema.default(waterfallExample)}
const meta=(recipe,p)=>({schemaVersion:1,renderer:'elevation-waterfall-grid-v1',recipe,dropLevels:p.drop,dropPixels:p.faceBottom-p.faceTop,face:{x:p.connected[0],y:p.faceTop,width:p.connected.length,height:p.faceBottom-p.faceTop},sourceWetPixels:p.top,basinWetPixels:p.bottom,frameCount:6,frameDurationMs:WATER_FRAME_MS,loop:true,frameWidth:p.base.w,frameHeight:p.base.h})
register('terrain.elevation.waterfall_preview','Preview validated standalone grid-elevation waterfall from connected upper/lower wet cells. Not a unified terrain scene.',{...fields,frame:int(0,5).default(0)},{recipe:waterfallExample,frame:0},(_,{recipe,frame})=>{
 const p=prepareWaterfall(recipe),b=png(waterfallFrame(p,frame))
 return {data:b.toString('base64'),mimeType:'image/png',fileName:'waterfall.png',metadata:{...meta(recipe,p),frame,sha256:digest(b)}}
},'preview')
register('terrain.elevation.waterfall_export','Export native six-frame waterfall atlas, projected water/fall masks and frame metadata. Not engine collision/navigation.',fields,{recipe:waterfallExample},(_,{recipe})=>{
 const p=prepareWaterfall(recipe),{atlas,frames}=waterfallAtlas(p),b=png(atlas),m=png(p.mask),f=png(p.fallMask)
 const metadata={...meta(recipe,p),columns:3,rows:2,atlasSha256:digest(b),maskSha256:digest(m),fallMaskSha256:digest(f),frames:frames.map((im,i)=>({x:i%3*im.w,y:Math.floor(i/3)*im.h,width:im.w,height:im.h,durationMs:WATER_FRAME_MS,sha256:digest(png(im))}))}
 return {data:Buffer.from(zip({'waterfall.png':b,'waterfall.json':jsonFile(metadata),'projected-water-mask.png':m,'fall-mask.png':f})).toString('base64'),mimeType:'application/zip',fileName:'waterfall.zip',metadata}
},'read')
