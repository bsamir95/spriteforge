// Read-only exact native scene-crop evaluation masks from existing authored
// layer roles. No predictions/thresholds here; only pre-existing annotations.
// Retained role classes are explicit; an allowed color alone is NOT semantics.
import {studio} from '../../../sdk.js'
import {decode,png,bitmap,region} from '../../../core/raster.js'
import {digest} from '../../../core/store.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {scenePropAnimationPlan} from '../../../public/scene-prop-animation.js'
const out=process.argv[2]??'sample/pro-reference-intelligence-g/material/scene-holdout'
mkdirSync(out,{recursive:true})
const root='sample/pro-style-world-f/',profile=JSON.parse(readFileSync(root+'style-profile.json')).style
const source=root+'scene/village-rooted.spriteforge',bytes=readFileSync(source)
const config=['building','tree','prop'].flatMap(k=>JSON.parse(readFileSync(root+'audit/'+k+'-role-manifest.json')).entries)
const colors=[[184,122,66],[125,145,166],[75,184,89],[208,105,152],[97,178,216],[232,164,88],[91,94,105]]
const classes=['wood','stone','vegetation','cloth','metal','ceramic','out-of-scope']
// Conservative mapping of factual material in source roles; fabric ramp on
// slate roofs is not cloth. Ambiguous roof, sand-role and accent colors stay
// unassessed, regardless of palette match.
const semantics={wood:0,bark:0,stone:1,leaves:2,grass:2,metal:4,glass:6,snow:6,soil:6}
const chosen=[
 {id:'scene-forge-lantern',rect:[180,50,240,165]},
 {id:'scene-tree-bank',rect:[22,270,176,170]},
 {id:'scene-cart-gate',rect:[415,246,203,108]},
]
const app=studio({database:':memory:'})
const decoded=r=>decode(Buffer.from(r.data,'base64'))
try{
 const projectId=(await app.call('project.import_file',{data:bytes.toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const version=(await app.call('workspace.inspect',{projectId})).version
 const sceneId='59c38677-797',baseId='432e334c-43b'
 const s=(await go('asset.inspect',{assetId:sceneId})).asset.sceneStage
 const composed=decoded(await go('scene.stage.preview',{assetId:sceneId})),base=decoded(await go('scene.stage.preview',{assetId:baseId}))
 assert.deepEqual([composed.w,composed.h],[base.w,base.h])
 const truth=new Uint8Array(composed.w*composed.h);truth.fill(255)
 const opaque=new Uint32Array(composed.w*composed.h) // last fully opaque predicted authored contribution
 // We intentionally leave terrain unknown except explicit soil-path source
 // ramp on native base, no grass label imbalance. Exclude nonexact base.
 for(let i=0;i<truth.length;i++){
  const c='#'+base.data.subarray(i*4,i*4+3).toString('hex')
  if(base.data[i*4+3]===255&&profile.materials.soil.includes(c)){truth[i]=6;opaque[i]=base.data.readUInt32BE(i*4)}
 }
 for(const p of [...s.props].sort((a,b)=>a.y-b.y)){
  const a=(await go('asset.inspect',{assetId:p.assetId})).asset
  const plan=p.animation?scenePropAnimationPlan(a,p.animation):null
  const frame=plan?plan.order[plan.initialIndex]:0
  const asset=decoded(await go('render.preview',{assetId:a.id,frame}))
  const labels=new Uint8Array(a.width*a.height);labels.fill(255)
  for(const l of a.layers){
   const o=a.frames[frame].overrides?.[l.id]??{}
   if(!(o.visible??l.visible))continue
   const im=decoded(await go('render.preview',{assetId:a.id,frame,layerId:l.id}))
   const r=config.find(e=>e.assetName===a.name&&e.layerName===l.name)
   for(let i=0;i<labels.length;i++){
    if(!im.data[i*4+3])continue
    labels[i]=255 // higher ambiguous/translucent layer erases known attribution
    if(im.data[i*4+3]!==255||(o.opacity??l.opacity)!==1||l.blend!=='normal'||!r||r.effect||r.specialRole)continue
    const c='#'+im.data.subarray(i*4,i*4+3).toString('hex')
    if(r.accents.includes(c)||asset.data.readUInt32BE(i*4)!==im.data.readUInt32BE(i*4))continue
    if(l.name.startsWith('Roof')||l.name.startsWith('Chimney')||l.name.includes('Lean-to'))continue
    // Lookup all nominated material ramps before mapping; duplicate tones
    // across wood/sand/stone/metal remain ambiguous, never arbitrarily classified.
    const roles=r.materials.filter(k=>profile.materials[k]?.includes(c))
    if(roles.length===1&&Object.hasOwn(semantics,roles[0]))labels[i]=semantics[roles[0]]
   }
  }
  const x=Math.floor(p.x-(p.anchor?.[0]??a.width/2)),y=p.y-(p.anchor?.[1]??a.height)
  for(let j=0;j<a.height;j++)for(let i=0;i<a.width;i++){
   const at=j*a.width+i,xx=x+i,yy=y+j
   if(xx<0||yy<0||xx>=composed.w||yy>=composed.h||!asset.data[at*4+3])continue
   const k=yy*composed.w+xx
   truth[k]=asset.data[at*4+3]===255?labels[at]:255
   opaque[k]=asset.data.readUInt32BE(at*4)
  }
 }
 // The separate player or any semitransparent contribution may occlude a
 // lower source. A label survives only if scene actual final RGBA also agrees.
 for(let i=0;i<truth.length;i++)if(truth[i]!==255&&composed.data.readUInt32BE(i*4)!==opaque[i])truth[i]=255
 const rows=[]
 for(const {id,rect} of chosen){
  const [x,y,w,h]=rect,im=region(composed,x,y,w,h),mask=bitmap(w,h),counts=Array(7).fill(0)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const t=truth[(y+j)*composed.w+x+i]
   if(t===255)continue
   mask.data.set([...colors[t],255],(j*w+i)*4);counts[t]++
  }
  const image=join(out,id+'.png'),reviewMask=join(out,id+'-mask.png'),ib=png(im),mb=png(mask)
  writeFileSync(image,ib);writeFileSync(reviewMask,mb)
  rows.push({id,image,reviewMask,split:'test',authorDomain:'spriteforge-f-internal-scene',family:'spriteforge-f-village',rect,pngSha256:digest(ib),maskSha256:digest(mb),rgbaSha256:digest(im.data),counts:Object.fromEntries(classes.map((c,i)=>[c,counts[i]])),unassessedOpaque:w*h-counts.reduce((a,b)=>a+b,0)})
 }
 assert.equal((await app.call('workspace.inspect',{projectId})).version,version)
 writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:'spriteforge-material-scene-holdout-v1',source,sourceSha256:digest(bytes),sceneId,baseId,selection:'Fixed crops of actual integrated scene, exact reviewed material roles; conservative unknown; no model predictions',profile:root+'style-profile.json',labels:classes,examples:rows},null,2)+'\n')
 console.log(rows.map(({id,counts,unassessedOpaque})=>({id,counts,unassessedOpaque})))
}finally{await app.close()}
