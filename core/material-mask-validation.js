import { check } from './raster.js'

// Shared pure binary mask validator. Importing it never registers tools.
export function validateMaterialMask(bytes){
  let count=0
  for(let i=0;i<bytes.length;i+=4){
    const v=bytes.readUInt32BE(i)
    check(v===0||v===0xffffffff,'Invalid named material mask')
    if(v)count++
  }
  check(count>0,'Empty named material mask')
  return count
}


// A saved mask is a fixed reviewed canvas-space scope, not a semantic label.
// Revalidate on use; portable input and normal writes already enforce binary.
export function namedMaterialMask(store,asset,maskId){
  const meta=asset.materialMasks?.find(m=>m.id===maskId)
  check(meta,'No such named material mask')
  const raster=store.pixels(asset,meta.mask)
  check(raster.w===asset.width&&raster.h===asset.height,'Named material mask does not match the canvas')
  const pixels=validateMaterialMask(raster.data)
  return {meta,raster,pixels}
}
