import {studio} from '../../sdk.js'
import {bitmap,decode,png,blit,resize} from '../../core/raster.js'
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2]||'multiface-art-output');mkdirSync(dir,{recursive:true});const out=pathToFileURL(dir+'/'),put=(n,b)=>writeFileSync(new URL(n,out),b)
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
const palette=['#342A32','#503C42','#694936','#896047','#B47B52','#D9A36A','#EAC58A']
const faces=[]
async function make(name,w,h,bg,marks){
 const a=(await call('asset.create',{name,width:w,height:h})).result.asset
 const paint=async(kind,color,p,filled=false)=>call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind,color,points:p,filled})
 await paint('rectangle',bg,[[0,0],[w-1,h-1]],true)
 for(const [color,x1,y1,x2,y2] of marks)await paint('pencil',color,[[x1,y1],[x2,y2]])
 const png64=(await call('render.preview',{assetId:a.id})).result.data, bytes=Buffer.from(png64,'base64'),r=decode(bytes)
 assert.equal([r.w,r.h].join(','),[w,h].join(','));for(let i=3;i<r.data.length;i+=4)assert.equal(r.data[i],255)
 put(name+'.png',bytes);faces.push({name,w,h,r,sha256:createHash('sha256').update(bytes).digest('hex')});return r
}
try{
 await call('style.update',{patch:{palette,locked:true,lighting:'Upper left'}})
 // Original flat wood board faces. Staggered grain and restrained edge shade, same project palette.
 await make('front',24,22,palette[3],[
 [palette[1],0,0,23,0],[palette[1],0,21,23,21],[palette[1],0,1,0,20],[palette[1],23,1,23,20],
 [palette[2],1,1,1,20],[palette[2],22,1,22,20],[palette[2],2,7,21,7],[palette[2],2,14,21,14],
 [palette[4],4,3,11,3],[palette[4],15,5,20,5],[palette[2],5,6,9,6],
 [palette[4],6,9,13,9],[palette[4],15,12,19,12],[palette[2],8,12,11,12],
 [palette[4],4,17,10,17],[palette[4],13,18,19,18],[palette[2],6,19,11,19],
 [palette[4],2,1,21,1],[palette[3],2,2,21,2],[palette[2],1,20,22,20],[palette[4],2,19,21,19],
 [palette[4],2,2,2,18],[palette[3],3,3,3,18],[palette[3],20,3,20,18],[palette[4],21,2,21,18],
 [palette[1],2,4,2,4],[palette[1],21,4,21,4],[palette[1],2,17,2,17],[palette[1],21,17,21,17],
 [palette[1],9,7,14,7],[palette[1],9,8,14,8],[palette[2],9,9,14,9],[palette[4],10,7,13,7],
 [palette[1],11,8,12,8]])
 await make('side',10,22,palette[2],[
 [palette[1],0,0,9,0],[palette[1],0,21,9,21],[palette[1],0,1,0,20],[palette[1],9,1,9,20],
 [palette[1],1,7,8,7],[palette[1],1,14,8,14],
 [palette[3],2,3,5,3],[palette[3],5,5,7,5],[palette[3],2,10,5,10],[palette[3],4,12,7,12],[palette[3],3,16,6,16],[palette[3],5,18,7,18],
 [palette[3],1,1,8,1],[palette[3],1,19,8,19],[palette[1],1,20,8,20],
 [palette[3],1,2,1,18],[palette[3],8,2,8,18],[palette[1],1,4,1,4],[palette[1],8,4,8,4],[palette[1],1,17,1,17],[palette[1],8,17,8,17]])
 await make('top',24,8,palette[4],[
 [palette[3],0,0,23,0],[palette[3],0,7,23,7],[palette[3],0,1,0,6],[palette[3],23,1,23,6],
 [palette[3],1,4,22,4],[palette[5],3,2,10,2],[palette[5],14,2,20,2],[palette[5],5,6,13,6],[palette[3],13,3,17,3],
 [palette[5],1,1,22,1],[palette[3],1,2,1,6],[palette[3],22,2,22,6],[palette[5],2,5,6,5],[palette[3],16,6,20,6]])
 const get=(r,x,y)=>r.data.subarray(4*(y*r.w+x),4*(y*r.w+x)+4)
 const dst=bitmap(64,64),ownership=new Uint8Array(64*64),overlaps=[]
 const geom=[{n:'top',o:[12,23],u:[24,0],v:[10,-8]},{n:'side',o:[36,23],u:[10,-8],v:[0,22]},{n:'front',o:[12,23],u:[24,0],v:[0,22]}]
 const project=(g,draw)=>{const f=faces.find(q=>q.name===g.n),[ox,oy]=g.o,[ux,uy]=g.u,[vx,vy]=g.v,det=ux*vy-uy*vx;let count=0,used=new Set()
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){let dx=x+.5-ox,dy=y+.5-oy,s=(dx*vy-dy*vx)/det,t=(ux*dy-uy*dx)/det;if(s>=0&&s<1&&t>=0&&t<1){let sx=Math.min(f.w-1,Math.floor(s*f.w)),sy=Math.min(f.h-1,Math.floor(t*f.h)),i=y*64+x;used.add(sy*f.w+sx);count++;if(draw){if(ownership[i])overlaps.push([x,y]);ownership[i]++;get(f.r,sx,sy).copy(dst.data,4*i)}}}
  return {name:g.n,targetPixels:count,uniqueSourceTexels:used.size,sourceTexels:f.w*f.h}
 }
 const metrics=geom.map(g=>project(g,true));assert.equal(overlaps.length,0)
 const poly=[[12,23],[22,15],[46,15],[46,37],[36,45],[12,45]]
 const inside=(x,y)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit}return hit}
 let gaps=0,outside=0;for(let y=0;y<64;y++)for(let x=0;x<64;x++){const a=inside(x+.5,y+.5),b=ownership[y*64+x]>0;if(a&&!b)gaps++;if(!a&&b)outside++}assert.equal(gaps,0);assert.equal(outside,0)
 const ref=decode(readFileSync(new URL('../../sample/asset-production-pro/pilot19-world-props/produce-crates.png',import.meta.url)))
 const older=decode(readFileSync(new URL('../../sample/reference-multiface/v1/coherent-1x.png',import.meta.url)));const compare=bitmap(192,64);blit(compare,older,0,0);blit(compare,dst,64,0);blit(compare,ref,128+14,14);put('project-crates-comparison-1x.png',png(compare));put('project-crates-comparison-4x.png',png(resize(compare,768,256)))
 // Pixel center partition: no uncovered cells in the enclosing union of three faces.
 const before=bitmap(64,64); // current-style independent upright faces, missing top
 for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(ownership[y*64+x]&&y>=23)dst.data.copy(before.data,4*(y*64+x),4*(y*64+x),4*(y*64+x)+4)
 // above wrongly removes sloping visible side above y=23; draw only front+side using a fresh target via recorded masks below.
 before.data.fill(0)
 for(const g of geom.filter(q=>q.n!=='top')){const f=faces.find(q=>q.name===g.n),[ox,oy]=g.o,[ux,uy]=g.u,[vx,vy]=g.v,det=ux*vy-uy*vx;for(let y=0;y<64;y++)for(let x=0;x<64;x++){const dx=x+.5-ox,dy=y+.5-oy,s=(dx*vy-dy*vx)/det,t=(ux*dy-uy*dx)/det;if(s>=0&&s<1&&t>=0&&t<1)get(f.r,Math.floor(s*f.w),Math.floor(t*f.h)).copy(before.data,4*(y*64+x))}}
 put('coherent-1x.png',png(dst));put('coherent-4x.png',png(resize(dst,256,256)));put('baseline-two-face-1x.png',png(before));put('baseline-two-face-4x.png',png(resize(before,256,256)))
 const source=bitmap(24+10+24+4,22);let off=0;for(const f of faces){blit(source,f.r,off,0);off+=f.w+2}put('source-faces-1x.png',png(source));put('source-faces-4x.png',png(resize(source,source.w*4,source.h*4)))
 const result={description:'Original flat wood planes made with SpriteForge SDK draw.stroke; raster prototype only, not a product feature.',vertices:{A:[12,23],B:[36,23],C:[46,15],D:[22,15],E:[36,45],F:[12,45],G:[46,37]},faceMetrics:metrics,overlapPixels:overlaps.length,interiorGaps:gaps,outsideCoverage:outside,comparison:'Left old prototype, center v2, right existing authored project produce-crates; not matched subject or quality equivalent.',sharedPalette:palette,source:faces.map(({name,w,h,sha256})=>({name,w,h,sha256})),baseline:'Two projected upright faces without a top; not a benchmark for product automatic composition.',limitations:['Explicit manually authored faces and manual matching anchors','No inferred hidden surfaces or semantic material detection','No native GUI or engine validation','Half-open nearest raster rules; no invented colours; visual quality not independently approved']}
 put('metrics.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2))
}finally{app.close()}
