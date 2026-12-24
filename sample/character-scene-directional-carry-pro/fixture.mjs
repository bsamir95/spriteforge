// Actual reusable native Willow source + existing authored front/side cels.
// No asset synthesis or redraw, no changes to front pilot or source files.
import assert from 'node:assert/strict'
import {makeNativeCarryScene} from '../character-scene-carry-pro/fixture.mjs'
import {bounds,region,blit} from '../../core/raster.js'
export const facings=['down','left','right']
export const actionTags=['floor-pickup','floor-putdown','carry-idle','carry-walk']
export function makeDirectionalCarryScene(){
 const f=makeNativeCarryScene()
 try{
  const variants={}
  for(const direction of facings){
   const asset=f.get(f.group[direction]),layer=asset.layers.find(l=>l.name==='Wooden floor crate')
   const orders=Object.fromEntries(actionTags.map(tag=>[tag,asset.clips.find(c=>c.tag===tag).order]))
   const isolated=f.e.store.render(asset,orders['floor-pickup'][0],layer.id),box=bounds(isolated)
   const crop=region(isolated,box.x,box.y,box.w,box.h),objectAnchor=[Math.floor(box.w/2),box.h]
   const floorOffset=[box.x+objectAnchor[0]-f.root[0],box.y+objectAnchor[1]-f.root[1]]
   // Ground contact remains identical before grasp through release exactly;
   // only authored cels are used.
   for(const index of [...orders['floor-pickup'].slice(0,4),...orders['floor-putdown'].slice(2)])
    assert.deepEqual(f.e.store.render(asset,index,layer.id),isolated)
   const body=structuredClone(asset);body.layers.find(l=>l.id===layer.id).visible=false
   for(const index of [...orders['floor-pickup'].slice(0,3),...orders['floor-putdown'].slice(3)]){
    const im=f.e.store.render(body,index)
    assert.deepEqual(blit({...im,data:Buffer.from(im.data)},isolated),f.e.store.render(asset,index),direction+' separated native body + crate exact')
   }
   variants[direction]={asset,layer,orders,isolated,box,crop,objectAnchor,floorOffset}
  }
  assert.deepEqual(variants.down.floorOffset,[0,2]);assert.deepEqual(variants.left.floorOffset,[-9,3]);assert.deepEqual(variants.right.floorOffset,[10,3])
  assert.deepEqual(variants.left.objectAnchor,[4,8]);assert.deepEqual(variants.right.objectAnchor,[4,8])
  const spawn=[112,176],propIndex=f.propIndex
  const base={...f.base,spawn:[3,5],props:f.base.props.map((p,i)=>i===propIndex?{...p,x:spawn[0]+variants.down.floorOffset[0],y:spawn[1]+variants.down.floorOffset[1]}:p)}
  const front={...base,player:{...base.player,carry:{propIndex,carrySpeed:8}}}
  const directional={...front,player:{...front.player,carry:{...front.player.carry,mode:'three'}}}
  return {...f,variants,spawn,base,front,directional}
 }catch(err){f.close();throw err}
}
