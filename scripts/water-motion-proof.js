import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import gifenc from 'gifenc'
import {png} from '../core/raster.js'
import {waterwayExample} from '../core/waterway-pilot.js'
import {prepareWaterMotion,waterMotionAtlas,WATER_FRAME_MS} from '../core/waterway-motion.js'
const r={...waterwayExample,bridges:[{from:[238,137],to:[238,237],width:24}]}
const {atlas,frames}=waterMotionAtlas(prepareWaterMotion(r))
const base=resolve(process.argv[2]||'water-motion-proof')
writeFileSync(base+'.png',png(atlas))
// Exact RGB palette; no lossy quantization or interpolation.
const palette=[],indices=new Map()
for(const f of frames)for(let i=0;i<f.data.length;i+=4){
  const k=f.data.readUIntBE(i,3)
  if(!indices.has(k)){indices.set(k,palette.length);palette.push([f.data[i],f.data[i+1],f.data[i+2]])}
}
if(palette.length>256)throw Error('GIF palette exceeded')
const gif=gifenc.GIFEncoder()
for(const f of frames){
  const pix=new Uint8Array(f.w*f.h)
  for(let i=0;i<pix.length;i++)pix[i]=indices.get(f.data.readUIntBE(i*4,3))
  gif.writeFrame(pix,f.w,f.h,{palette,delay:WATER_FRAME_MS,repeat:0})
}
gif.finish();writeFileSync(base+'.gif',Buffer.from(gif.bytes()))
