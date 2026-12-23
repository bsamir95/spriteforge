import {edit,id,int,rgb,z} from './registry.js'
import {check,color} from './raster.js'
import {protectedRasterMask} from './protected-regions.js'

const mod=(n,m)=>((n%m)+m)%m
function noise(seed,x,y){
  let n=(seed^Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b))>>>0
  n=Math.imul(n^(n>>>16),0x7feb352d)
  return (n^(n>>>15))>>>0
}
const fields={
  layerId:id,baseColors:z.array(rgb).min(1).max(16),joint:rgb,highlight:rgb.optional(),
  axis:z.enum(['horizontal','vertical']).default('horizontal'),
  course:int(4,32).default(7),length:int(6,64).default(14),
  jointJitter:int(0,2).default(0),phaseX:int(0,2047).default(0),phaseY:int(0,2047).default(0),seed:int(0,2147483647).default(0),
  light:z.enum(['upper-left','upper-right']).default('upper-left')
}
const inkKey=c=>color(c).slice(0,3).join(',')
edit('draw.material_courses',
  'Add deterministic staggered masonry or plank joint pixels to explicitly selected opaque base colors on one existing raster layer. Uses canvas-aligned courses, optional sparse directional edge highlights, preserves one-pixel contour, holes, saved protected pixels and all other colors. Palette locked colors must match exactly. One Undo; no automatic material recognition or new asset.',
  fields,{layerId:'wall',baseColors:['#997453'],joint:'#76583d',highlight:'#ba9265',course:7,length:14},
  ({p,store},o,a,l)=>{
    check(a.width<=256&&a.height<=256&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&
      !a.directionSet&&!a.styleFamily&&!a.tileset&&!a.grid&&!a.sceneStage&&!l.vector&&!l.mask&&
      !l.attachment&&l.visible&&l.opacity===1&&!Object.keys(a.frames[0].overrides[l.id]??{}).length,
      'Material courses require a visible static raster layer without transforms, masks or overrides (max 256px)')
    check(!l.x&&!l.y,'Material courses require a canvas-aligned layer')
    check(a.selection,'Select the material region first')
    const baseKeys=new Set(o.baseColors.map(inkKey)),joint=color(o.joint),highlight=o.highlight?color(o.highlight):null
    check(!baseKeys.has(inkKey(o.joint))&&(!o.highlight||!baseKeys.has(inkKey(o.highlight)))&&
      (!o.highlight||inkKey(o.joint)!==inkKey(o.highlight)),'Choose distinct base, joint and highlight colors')
    if(p.style.locked){
      const locked=new Set(p.style.palette.map(inkKey))
      check([...baseKeys,inkKey(o.joint),...(o.highlight?[inkKey(o.highlight)]:[])].every(c=>locked.has(c)),
        'All material course colors must exist in the locked palette')
    }
    const r=store.pixels(a,l.pixels),sel=store.pixels(a,a.selection),guard=protectedRasterMask(store,a),{w,h}=r
    check(w===a.width&&h===a.height,'Material courses require canvas-size raster')
    const eligible=new Uint8Array(w*h)
    for(let i=0;i<w*h;i++){
      const at=i*4
      eligible[i]=r.data[at+3]===255&&sel.data[at+3]===255&&baseKeys.has(Array.from(r.data.subarray(at,at+3)).join(','))?1:0
    }
    const isEligible=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&eligible[y*w+x]
    let joints=0,highlights=0,protectedPixels=0,contourPixels=0
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!isEligible(x,y))continue
      const at=(y*w+x)*4
      if(guard?.data[at+3]){protectedPixels++;continue}
      if(!isEligible(x-1,y)||!isEligible(x+1,y)||!isEligible(x,y-1)||!isEligible(x,y+1)){
        contourPixels++;continue
      }
      const u=(o.axis==='horizontal'?x-o.phaseX:y-o.phaseY)
      const v=(o.axis==='horizontal'?y-o.phaseY:x-o.phaseX)
      const row=Math.floor(v/o.course),inCourse=mod(v,o.course)
      // Shift alternate courses by half a block. Native pixel positions remain
      // stable when a selection is resized or neighboring regions are edited.
      const jitter=o.jointJitter?noise(o.seed,row,0)%(2*o.jointJitter+1)-o.jointJitter:0
      const offset=mod(row,2)*Math.floor(o.length/2)+jitter
      const inBlock=mod(u+offset,o.length),block=Math.floor((u+offset)/o.length)
      let ink=null
      if(inCourse===0||inBlock===0)ink=joint
      else if(highlight&&o.course>=5){
        const courseLit=o.axis==='horizontal'?inCourse===1:inCourse===(o.light==='upper-left'?1:o.course-1)
        const jointLit=o.axis==='horizontal'?inBlock===(o.light==='upper-left'?1:o.length-1):inBlock===1
        // Short coherent highlights, not independent white noise or gradients.
        const span=2+noise(o.seed,row,block)%Math.max(1,Math.floor(o.length/3))
        const start=2+(noise(o.seed+1,row,block)%Math.max(1,o.length-span-3))
        if((courseLit&&inBlock>=start&&inBlock<start+span)||(jointLit&&inCourse>=2&&inCourse<=Math.min(3,o.course-2)))ink=highlight
      }
      if(ink){r.data.set(ink,at);if(ink===joint)joints++;else highlights++}
    }
    check(joints+highlights>0,'No selected interior material pixels would change')
    l.pixels=store.put(r)
    return {jointPixels:joints,highlightPixels:highlights,changedPixels:joints+highlights,protectedPixels,contourPixels}
  })
