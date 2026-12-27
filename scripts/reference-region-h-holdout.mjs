// Frozen independent source-only ROI choices established by native visual
// inspection before withheld layer truth is seen. No thresholds are tuned.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,png,resize} from '../core/raster.js'
const folder=resolve(process.argv[2]??'sample/pro-reference-intelligence-h/holdout'),out=resolve(process.argv[3]??'output/reference-region-h-holdout')
const choices=[
 {slug:'rope-winch',name:'wheel',roi:{x:19,y:11,width:31,height:36},seed:[33,27],exclude:[49,25]},
 {slug:'corner-apothecary',name:'window-front',roi:{x:16,y:53,width:15,height:11},seed:[21,58]},
 {slug:'corner-apothecary',name:'window-right',roi:{x:65,y:42,width:15,height:18},seed:[70,50]},
 {slug:'climbing-trellis',name:'foliage',roi:{x:8,y:10,width:35,height:33},seed:[19,15],exclude:[39,17]}
]
mkdirSync(out,{recursive:true});writeFileSync(join(out,'frozen-choices.json'),JSON.stringify(choices,null,2)+'\n')
const app=studio({database:':memory:'}),report=[]
try{
 for(const c of choices){
  const bytes=readFileSync(join(folder,c.slug,'source.png')),im=decode(bytes),projectId=(await app.call('project.create',{name:c.slug+' '+c.name})).result.id
  const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,r.error?.message);return r}
  const a=(await go('image.import',{name:c.name,png:bytes.toString('base64')})).result.asset
  const sel=await go('selection.create_mask',{assetId:a.id,mode:'rectangle',...c.roi}),args={assetId:a.id,layerId:a.layers[0].id,x:c.seed[0],y:c.seed[1],withinSelection:true,expectedVersion:sel.version,...(c.exclude?{exclude:c.exclude}:{})}
  const old=(await go('reference_part.preview',args)).result,newReview=(await go('reference_part.preview',{...args,connectivity:'silhouette'})).result
  const name=c.slug+'-'+c.name,saveMask=(s,result)=>writeFileSync(join(out,name+'-'+s+'-mask.png'),result.mask?Buffer.from(result.mask,'base64'):png(bitmap(im.w,im.h)))
  saveMask('old',old);saveMask('new',newReview)
  const board=bitmap(im.w*3+8,im.h);blit(board,im);blit(board,decode(Buffer.from(old.data,'base64')),im.w+4,0);blit(board,decode(Buffer.from(newReview.data,'base64')),2*(im.w+4),0)
  writeFileSync(join(out,name+'-native.png'),png(board));writeFileSync(join(out,name+'-3x.png'),png(resize(board,board.w*3,board.h*3)))
  assert.equal((await go('workspace.inspect')).version,sel.version)
  const short=r=>({status:r.status,...(r.candidate?{pixels:r.candidate.pixels,bounds:r.candidate.bounds,material:r.candidate.material}:{reason:r.reason})})
  report.push({...c,old:short(old),review:short(newReview),applied:false})
 }
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{app.close()}
