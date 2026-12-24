// Actual integrated native field actor + original Willow map. No flattening.
// Scene opts into the conservative down/right, one nominated soil cell pilot.
import assert from 'node:assert/strict'
import {region} from '../../core/raster.js'
import {makeNativeCarryScene} from '../character-scene-carry-pro/fixture.mjs'
import {createFieldArt} from './field-art.mjs'
const actorFile=new URL('../character-native-field-pro/integrated/field-actions.spriteforge',import.meta.url)
const proofFile=new URL('../character-native-field-pro/integrated/proof.json',import.meta.url)
export const cell=[3,4],facings=['down','right'],fieldTags=['field-dig','field-water']
export function makeFieldScene(){
 const f=makeNativeCarryScene({actorFile,proofFile})
 try{
  const mapId=f.original.mapId,map=f.get(mapId),atlas=f.get(map.atlasId)
  assert.equal(atlas.tileset.foreground,'soil');assert.equal(atlas.tileset.background,'grass')
  assert.ok([-1,0,1].every(dy=>[-1,0,1].every(dx=>map.grid[cell[1]+dy][cell[0]+dx]==='1')))
  const [x,y]=cell,spawn=[x*32+16,y*32+16],terrain=f.e.store.render(map)
  const baseCell=region(terrain,x*32,y*32,32,32)
  const result=createFieldArt({go:f.go,get:f.get,e:f.e,mapId,cells:[cell]})
  assert.equal(result.length,1);const art=result[0]
  assert.deepEqual(art.cell,cell);assert.deepEqual(art.baseImage,baseCell)
  assert.deepEqual(f.e.store.render(f.get(art.baseAssetId)),baseCell)
  assert.deepEqual(f.e.store.render(f.get(art.dugAssetId)),art.dugImage)
  assert.deepEqual(f.e.store.render(f.get(art.wetAssetId)),art.wetImage)
  const base={...f.original,spawn:cell,player:{...f.base.player}}
  const field={...base,player:{...base.player,field:{mode:'down-right',cells:[cell],dugAssetId:art.dugAssetId,wetAssetId:art.wetAssetId}}}
  const donors=Object.fromEntries(facings.map(d=>{
   const a=f.get(f.group[d]);return[d,{asset:a,dig:a.clips.find(c=>c.tag==='dig'),water:a.clips.find(c=>c.tag==='water')}]
  }))
  for(const d of facings){assert.ok(donors[d].dig&&donors[d].water);assert.equal(donors[d].dig.order.length,7);assert.equal(donors[d].water.order.length,8)}
  return {...f,base,field,cell,spawn,art,donors,terrain,baseCell}
 }catch(err){f.close();throw err}
}
