// Review-only ground art fixture. Native runs authored from explicit world
// patch/tuft shapes; scene geometry and every original path alpha stay fixed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot20-ground-art');await mkdir(out,{recursive:true})
const source=resolve(process.argv[3]??'/tmp/pilot19-gameplay-scene-final/gameplay-scale-village.spriteforge'),app=studio({database:':memory:'}),projectId=(await app.call('project.import_file',{data:(await readFile(source)).toString('base64')})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result,W=(n,b)=>writeFile(join(out,n),b),sha=b=>createHash('sha256').update(b).digest('hex')
const inside=(p,x,y)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]))hit=!hit}return hit}
const distEdge=(p,x,y)=>Math.min(...p.map((a,i)=>{const b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)}))
const seedHash=(x,y)=>((Math.imul(x+27,1597334677)^Math.imul(y+91,3812015801))>>>0)
const patches=[
 // Authored meadow/shaded pockets near actual tree trunks, not grid stamps.
 ['dark',[[15,100],[23,91],[40,90],[55,94],[66,101],[82,105],[87,116],[79,124],[65,124],[56,132],[39,129],[24,126],[13,115]]],
 ['dark',[[104,126],[113,118],[128,119],[139,125],[152,124],[165,135],[169,144],[158,150],[142,151],[130,160],[110,155],[97,145]]],
 ['light',[[47,162],[65,158],[81,165],[100,164],[118,174],[122,185],[112,191],[96,190],[85,198],[65,194],[47,184],[40,174]]],
 ['dark',[[332,119],[349,111],[366,116],[379,121],[394,117],[411,120],[434,116],[450,124],[462,133],[452,143],[429,151],[414,148],[397,154],[375,151],[355,146],[337,139]]],
 ['light',[[470,86],[486,80],[505,83],[519,90],[537,89],[555,99],[559,110],[549,116],[535,115],[517,120],[502,115],[482,112],[468,103]]],
 ['light',[[69,233],[86,229],[100,237],[114,238],[125,248],[120,257],[104,259],[90,255],[74,261],[62,249]]],
 ['dark',[[18,389],[30,378],[48,381],[59,387],[74,380],[86,374],[103,374],[117,383],[125,394],[129,406],[118,414],[94,415],[76,420],[56,430],[34,426],[18,411]]],
 ['light',[[163,357],[177,349],[191,352],[204,359],[221,360],[232,369],[225,379],[209,381],[193,376],[178,380],[164,370]]],
 ['dark',[[539,389],[554,380],[568,384],[580,389],[594,386],[607,380],[624,383],[637,391],[639,411],[625,421],[608,421],[588,431],[571,429],[551,420],[536,408]]],
 ['light',[[552,283],[567,276],[584,278],[596,287],[611,288],[622,298],[618,307],[599,311],[583,306],[565,311],[548,303]]],
 ['light',[[331,377],[345,374],[361,382],[376,382],[389,392],[385,401],[371,407],[356,403],[339,408],[326,398],[325,387]]],
 ['dark',[[282,349],[299,344],[317,348],[336,348],[350,355],[346,363],[327,369],[309,366],[295,369],[280,362]]],
]
const tuftGroups=[
 [[34,132],[41,137],[58,137],[69,132]],[[112,161],[119,167],[139,158],[149,161]],[[80,180],[88,187],[109,182]],
 [[351,154],[365,160],[386,155],[420,160],[440,154]],[[468,138],[478,143],[492,139]],[[84,237],[94,244],[116,244]],
 [[24,329],[34,333],[50,329]],[[122,303],[135,307],[150,300]],[[193,252],[204,247],[218,248]],
 [[359,272],[371,279],[384,276]],[[440,273],[452,278],[462,275]],[[523,261],[536,267],[551,261]],
 [[42,423],[56,432],[69,424],[91,418],[121,416]],[[170,373],[189,379],[214,377]],
 [[245,367],[256,370],[269,367]],[[317,382],[332,389],[348,385]],[[383,337],[384,350],[381,361],[382,372]],
 [[549,416],[562,430],[584,425],[605,426],[614,417]],[[568,313],[587,312],[609,317]]
]
const blades=[
 [[0,0],[-1,-1],[-1,-2],[1,0],[2,-1],[2,-2]],
 [[0,0],[0,-1],[-1,-2],[1,-1],[2,-1]],
 [[0,0],[-1,0],[-2,-1],[1,-1],[1,-2]],
 [[0,0],[1,0],[2,-1],[0,-1],[-1,-2]],
]
try{
 const ws=await go('workspace.inspect'),old=ws.assets.find(a=>a.sceneStage),scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const path=scene.pathOverlay,baseLayer=decode(Buffer.from((await go('render.preview',{assetId:path.assetId,layerId:path.layerId})).data,'base64')),terrain=decode(Buffer.from((await go('render.preview',{assetId:scene.mapId})).data,'base64'))
 const basePreview=await go('scene.stage.preview',{scene}),baseScene=decode(Buffer.from(basePreview.data,'base64'));await W('scene-before.png',Buffer.from(basePreview.data,'base64'))
 const palettes=[
  {dark:'#638057',light:'#6d895d',blade:'#5f7952',tip:'#738d62'},
  {dark:'#607b54',light:'#708b60',blade:'#59734d',tip:'#789466'},
  {dark:'#607b54',light:'#6b875c',blade:'#58734c',tip:'#829768'},
 ]
 for(const [index,palette] of palettes.entries()){
  const pixels=new Map(),w=terrain.w,h=terrain.h
  const valid=(x,y)=>{if(x<0||y<0||x>=w||y>=h)return false;const at=(y*w+x)*4;const [r,g,b]=terrain.data.subarray(at,at+3);return baseLayer.data[at+3]===0&&g>r&&g>b&&r>=91&&r<=116&&g>=121&&g<=146&&b>=76&&b<=103}
  // Keep texture marks from native ground intact; only vary broad central
  // fill colors in the chosen grass palette range, with small broken edges.
  function paint(x,y,ink,onlyBase=false){if(!valid(x,y))return;const at=(y*w+x)*4;if(onlyBase&&!(Math.abs(terrain.data[at]-104)<=1&&Math.abs(terrain.data[at+1]-132)<=1&&Math.abs(terrain.data[at+2]-90)<=1))return;pixels.set(y*w+x,ink)}
  for(const [type,p] of patches){
   const xs=p.map(q=>q[0]),ys=p.map(q=>q[1])
   for(let y=Math.min(...ys);y<=Math.max(...ys);y++)for(let x=Math.min(...xs);x<=Math.max(...xs);x++){
    if(!inside(p,x,y))continue
    const edge=distEdge(p,x,y);if(edge<1.4&&seedHash(x>>1,y>>1)%5<2)continue
    paint(x,y,palette[type],true)
   }
  }
  for(const group of tuftGroups)for(const [j,[x,y]] of group.entries()){
   const marks=blades[seedHash(x,y)%blades.length]
   for(const [i,[dx,dy]] of marks.entries())paint(x+dx,y+dy,i===marks.length-1?palette.tip:palette.blade)
   if(index===2&&j===0){for(const [dx,dy] of [[-3,1],[-2,0],[-3,-1],[-1,1],[-1,0],[0,1]])paint(x+dx,y+dy,palette.blade);paint(x-2,y-1,palette.tip)}
  }
  const runs=[];for(const [i,ink] of [...pixels.entries()].sort((a,b)=>a[0]-b[0])){const x=i%w,y=Math.floor(i/w),last=runs.at(-1);if(last&&last.y===y&&last.x+last.length===x&&last.color===ink)last.length++;else runs.push({x,y,length:1,color:ink})}
  assert.ok(pixels.size>0&&runs.length<8192)
  const dup=await go('layer.duplicate',{assetId:path.assetId,layerId:path.layerId})
  const layerId=dup.layerId
  await go('layer.update',{assetId:path.assetId,layerId,patch:{name:'Quiet world meadow accents '+(index+1)}})
  const applied=await go('draw.pixel_runs',{assetId:path.assetId,layerId,runs});assert.equal(applied.changedPixels,pixels.size)
  const outLayer=decode(Buffer.from((await go('render.preview',{assetId:path.assetId,layerId})).data,'base64'))
  let oldNontransparent=0,added=0
  for(let i=0;i<baseLayer.data.length;i+=4){if(baseLayer.data[i+3]){oldNontransparent++;assert.equal(outLayer.data.readUInt32BE(i),baseLayer.data.readUInt32BE(i))}else if(outLayer.data[i+3])added++}
  assert.equal(added,pixels.size)
  const p=await go('scene.stage.preview',{scene:{...scene,pathOverlay:{assetId:path.assetId,layerId}}})
  const pngBytes=Buffer.from(p.data,'base64');await W('scene-candidate-'+(index+1)+'.png',pngBytes)
  const recipe={sourceAssetId:path.assetId,sourceLayerId:path.layerId,sourceLayerRgbaSha256:sha(baseLayer.data),newLayerRgbaSha256:sha(outLayer.data),addedPixels:added,oldNontransparentPathPixelsPreserved:oldNontransparent,runs,palette,variant:index+1}
  await W('ground-runs-'+(index+1)+'.json',JSON.stringify(recipe))
  console.log({variant:index+1,runs:runs.length,added,oldNontransparent,sha:recipe.newLayerRgbaSha256})
  await go('layer.delete',{assetId:path.assetId,layerId})
 }
}finally{app.close()}
