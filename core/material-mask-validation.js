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
