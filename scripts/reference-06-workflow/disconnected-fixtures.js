// Six new ORIGINAL native diagnostic sprites, authored only with SpriteForge
// draw.stroke. Geometry and manual review points are fixed before the
// segmentation call. Source-layer truth is exported separately; evaluation
// imports only the flattened sprite and the predeclared swatches/mark points.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,hex} from '../../core/raster.js'

const stress=process.argv.includes('--stress')
const OUT=resolve(process.argv[2]&&process.argv[2]!=='--stress'?process.argv[2]:stress?'sample/reference-06-workflow/seed-cap-stress':'sample/reference-06-workflow/heldout-materials')
const ink='#342a32'
const M={
 metal:['#503c42','#b18b52','#e0b969','#f1d79a'],
 glass:['#31535a','#47777c','#70a2a0','#a4c7b8'],
 leather:['#694936','#896047','#b47b52','#d9a36a'],
 wood:['#694936','#896047','#b47b52','#d9a36a','#eac58a'],
 plant:['#28483d','#3e6548','#58804d','#79a15a','#a9bc72'],
 clay:['#633e49','#94534d','#bd7459','#de9b70'],
 rope:['#b18b52','#e0b969','#f1d79a'],
 paper:['#ada49a','#d1c5b0','#eac58a']
}
const P=(color,points)=>({kind:'polygon',filled:true,color,points})
const R=(color,x,y,w,h)=>({kind:'rectangle',filled:true,color,points:[[x,y],[x+w-1,y+h-1]]})
const L=(color,...points)=>({kind:'pencil',color,points})
const layer=(role,...strokes)=>({role,strokes})
const part=(name,role,seed,review)=>({name,role,colors:M[role],seed,review})
const panel=(x,y,w,h,palette)=>[
 R(ink,x,y,w,h),R(palette[0],x+1,y+1,w-2,h-2),
 R(palette[1],x+2,y+2,w-4,h-4),L(palette[2],[x+2,y+2],[x+2,y+h-3]),
 L(palette[3]??palette[2],[x+3,y+2],[x+w-3,y+2])
]
const boot=(x)=>[
 P(ink,[[x+3,3],[x+15,3],[x+16,19],[x+20,22],[x+20,28],[x+2,28],[x+1,23]]),
 P(M.leather[0],[[x+4,4],[x+14,4],[x+15,20],[x+19,23],[x+19,27],[x+3,27],[x+2,23]]),
 P(M.leather[1],[[x+4,5],[x+11,5],[x+12,21],[x+17,24],[x+16,25],[x+3,25],[x+3,22]]),
 L(M.leather[2],[x+4,6],[x+4,17]),L(M.leather[3],[x+5,5],[x+10,5]),L(ink,[x+2,26],[x+18,26])
]
const leaves=(x,y)=>[
 P(ink,[[x,y+11],[x+3,y+5],[x+1,y+1],[x+5,y+2],[x+7,y],[x+10,y+4],[x+14,y+2],[x+13,y+7],[x+16,y+9],[x+9,y+13],[x+5,y+12]]),
 P(M.plant[1],[[x+2,y+10],[x+5,y+5],[x+3,y+3],[x+6,y+4],[x+7,y+2],[x+10,y+6],[x+12,y+4],[x+12,y+8],[x+14,y+9],[x+9,y+11],[x+5,y+10]]),
 L(M.plant[2],[x+4,y+9],[x+8,y+7],[x+7,y+3]),L(M.plant[3],[x+6,y+6],[x+7,y+4]),L(M.plant[4],[x+3,y+9],[x+5,y+6])
]
const bottle=(x,y)=>[
 P(ink,[[x+3,y],[x+9,y],[x+9,y+6],[x+12,y+10],[x+12,y+22],[x+9,y+24],[x+2,y+24],[x,y+22],[x,y+10],[x+3,y+6]]),
 P(M.glass[0],[[x+4,y+1],[x+8,y+1],[x+8,y+7],[x+11,y+11],[x+11,y+21],[x+8,y+23],[x+3,y+23],[x+1,y+21],[x+1,y+11],[x+4,y+7]]),
 P(M.glass[1],[[x+4,y+6],[x+7,y+6],[x+9,y+11],[x+9,y+20],[x+7,y+22],[x+3,y+22],[x+2,y+18],[x+2,y+11]]),
 L(M.glass[2],[x+3,y+12],[x+3,y+19]),L(M.glass[3],[x+3,y+11],[x+5,y+9])
]
const specs=[
 {slug:'harbor-lantern',w:42,h:44,category:'Props',parts:[part('Brass frame','metal',[15,5],[[15,34],[27,16]]),part('Glazed panes','glass',[12,16],[[21,16],[12,27],[21,27]])],
  protect:[{x:13,y:17,width:1,height:1}],excluded:[{x:22,y:28}],
  layers:[
   layer('metal',P(ink,[[10,9],[15,2],[25,2],[32,9],[30,12],[12,12]]),P(M.metal[1],[[13,9],[16,3],[24,3],[29,9],[28,10],[13,10]]),L(M.metal[2],[15,5],[24,5]),L(M.metal[0],[13,10],[28,10]),P(ink,[[10,32],[29,32],[34,36],[31,40],[10,40],[7,37]]),P(M.metal[1],[[11,33],[28,33],[32,36],[30,39],[11,39],[9,37]]),L(M.metal[2],[11,34],[28,34]),R(ink,26,12,4,19),R(M.metal[0],27,13,2,17)),
   layer('glass',...panel(10,13,8,9,M.glass),...panel(19,13,7,9,M.glass),...panel(10,24,8,8,M.glass),...panel(19,24,7,8,M.glass)),
   // Sewn blue ribbon at the carry loop shares all glass swatches; not glass.
   layer('unknown',R(ink,34,4,5,10),R(M.glass[1],35,5,3,8),L(M.glass[2],[35,5],[35,11]),L('#94534d',[34,14],[36,16]))
  ]},
 {slug:'cobbler-boots',w:53,h:35,category:'Props',parts:[part('Leather uppers','leather',[10,13],[[33,14]]),part('Metal buckles','metal',[12,10],[[36,10]])],
  protect:[],excluded:[],
  layers:[layer('leather',...boot(3),...boot(27)),
   layer('metal',R(ink,11,8,7,6),R(M.metal[1],12,9,5,4),R(M.metal[0],13,10,3,2),L(M.metal[2],[12,9],[16,9]),R(ink,35,8,7,6),R(M.metal[1],36,9,5,4),R(M.metal[0],37,10,3,2),L(M.metal[2],[36,9],[40,9])),
   layer('unknown',P(ink,[[47,2],[51,2],[52,7],[49,11],[46,8]]),P(M.leather[1],[[47,3],[50,3],[51,7],[49,9],[47,7]]),L(M.leather[2],[48,4],[48,7]))]},
 {slug:'apothecary-shelf',w:71,h:44,category:'Furniture',parts:[part('Timber rails','wood',[14,29],[[8,37]]),part('Bottle glass','glass',[9,15],[[27,17],[48,12]])],
  protect:[{x:9,y:29,width:2,height:1}],excluded:[],
  layers:[
   layer('wood',...panel(3,27,59,7,M.wood),...panel(3,35,59,7,M.wood)),
   layer('glass',...bottle(5,3),...bottle(24,3),...bottle(44,1)),
   // Folded cloth on the shelf is not bottle glass, despite matched RGBs.
   layer('unknown',P(ink,[[63,25],[69,26],[70,34],[64,36],[62,31]]),P(M.glass[1],[[64,26],[68,27],[69,33],[65,34],[63,31]]),L(M.glass[2],[65,28],[65,33]))
  ]},
 {slug:'herb-window-box',w:68,h:43,category:'Nature',parts:[part('Herb leaves','plant',[9,12],[[29,12],[50,12]]),part('Terracotta','clay',[8,29],[[52,36]])],
  protect:[],excluded:[{x:8,y:13}],
  layers:[
   layer('plant',...leaves(3,3),...leaves(23,3),...leaves(44,3)),
   layer('clay',P(ink,[[3,23],[63,23],[60,33],[7,33]]),P(M.clay[1],[[5,24],[61,24],[58,32],[8,32]]),L(M.clay[2],[6,25],[60,25]),L(M.clay[3],[9,26],[40,26]),P(ink,[[46,34],[57,34],[61,37],[57,40],[46,40],[44,37]]),P(M.clay[0],[[47,35],[56,35],[59,37],[56,39],[47,39],[45,37]]),L(M.clay[2],[48,36],[56,36])),
   // Painted green ceramic badge is not living plant.
   layer('unknown',R(ink,32,28,6,6),R(M.plant[2],33,29,4,4),L(M.plant[3],[34,29],[34,31]))
  ]},
 {slug:'survey-compass',w:48,h:40,category:'Props',parts:[part('Brass casing','metal',[13,8],[[24,34]]),part('Glass quadrants','glass',[13,15],[[25,15],[13,25],[25,25]])],
  protect:[{x:15,y:16,width:1,height:1}],excluded:[],
  layers:[
   layer('metal',P(ink,[[6,10],[13,4],[32,4],[39,10],[40,26],[32,33],[12,33],[5,26]]),P(M.metal[0],[[7,11],[14,5],[31,5],[38,11],[39,25],[31,32],[13,32],[6,25]]),P(M.metal[1],[[9,10],[14,6],[30,6],[35,10],[34,29],[30,31],[13,31],[8,25]]),L(M.metal[2],[10,8],[31,8]),R(ink,20,33,9,6),R(M.metal[1],21,34,7,4),L(M.metal[2],[22,34],[26,34])),
   layer('glass',...panel(10,11,10,10,M.glass),...panel(22,11,10,10,M.glass),...panel(10,22,10,8,M.glass),...panel(22,22,10,8,M.glass)),
   layer('unknown',P(ink,[[42,3],[46,7],[44,13],[41,10]]),P(M.glass[1],[[42,5],[45,7],[44,11],[42,9]]),L(M.glass[2],[43,6],[43,8]),L('#94534d',[16,19],[21,16],[21,21]))
  ]},
 {slug:'fishing-rack',w:75,h:50,category:'Furniture',parts:[part('Timber support','wood',[9,18],[[59,19],[30,7]]),part('Rope coils','rope',[18,24],[[42,31]])],
  protect:[{x:6,y:19,width:1,height:1}],excluded:[],
  layers:[
   layer('wood',...panel(4,10,11,33,M.wood),...panel(55,10,11,33,M.wood),...panel(17,4,36,8,M.wood)),
   layer('rope',P(ink,[[17,16],[33,16],[39,23],[37,33],[28,39],[18,35],[15,27]]),P(M.rope[0],[[18,17],[32,17],[37,23],[35,32],[28,37],[19,34],[16,27]]),P(ink,[[23,21],[31,21],[33,25],[31,31],[24,33],[20,28],[20,24]]),L(M.rope[1],[19,20],[30,19],[35,24],[34,28]),L(M.rope[2],[18,24],[19,29],[23,33]),
    P(ink,[[43,24],[49,22],[54,27],[54,35],[50,40],[44,39],[40,33]]),P(M.rope[0],[[43,25],[49,23],[53,27],[53,34],[49,39],[45,38],[41,33]]),P(ink,[[46,27],[49,27],[50,30],[49,35],[46,35],[44,32]]),L(M.rope[1],[43,28],[42,32],[44,35]),L(M.rope[2],[51,27],[52,32])),
   // Gold nameplate, not rope.
   layer('unknown',R(ink,68,14,6,9),R(M.rope[0],69,15,4,7),L(M.rope[1],[69,15],[72,15]),L(M.rope[2],[70,16],[70,20]))
  ]}
]
// Deliberate cap-stress family, excluded from the frozen six-family benchmark.
// Twelve separate panes, ten separate brass lugs, two unrelated same-RGB
// patches. It measures the historical six-positive-seed ceiling, not art.
const paneOrigins=Array.from({length:12},(_,i)=>[7+(i%4)*14,9+Math.floor(i/4)*16])
const lugOrigins=Array.from({length:10},(_,i)=>[4+(i%5)*13,i<5?2:58])
const stressSpec={slug:'observatory-glass-rack',w:78,h:65,category:'Architecture',
 parts:[part('Brass lugs','metal',[7,4],lugOrigins.slice(1).map(([x,y])=>[x+3,y+2])),
        part('Glass panes','glass',[10,13],paneOrigins.slice(1).map(([x,y])=>[x+3,y+4]))],
 protect:[{x:10,y:14,width:1,height:1}],excluded:[],
 layers:[
  layer('unknown',R('#694936',4,7,1,47),R('#896047',62,7,1,47),R('#694936',4,55,59,1)),
  layer('metal',...lugOrigins.flatMap(([x,y])=>panel(x,y,7,6,M.metal))),
  layer('glass',...paneOrigins.flatMap(([x,y])=>panel(x,y,11,13,M.glass))),
  layer('unknown',R(ink,68,15,7,8),R(M.glass[1],69,16,5,6),L(M.glass[2],[70,16],[70,21]),R(ink,69,30,6,7),R(M.metal[1],70,31,4,5),L(M.metal[2],[71,31],[71,35]))
 ]}
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const decode64=s=>decode(bytes(s))
mkdirSync(OUT,{recursive:true})
const app=studio({database:':memory:'}),rows=[]
try{
 for(const s of (stress?[stressSpec]:specs)){
  const projectId=(await app.call('project.create',{name:'Original holdout '+s.slug})).result.id
  const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  const asset=(await go('asset.create',{name:s.slug,width:s.w,height:s.h,category:s.category})).asset
  const rendered=[]
  for(const [i,l] of s.layers.entries()){
   const layerId=i?(await go('layer.create',{assetId:asset.id,name:l.role})).layerId:asset.layers[0].id
   if(!i)await go('layer.update',{assetId:asset.id,layerId,patch:{name:l.role}})
   for(const stroke of l.strokes)await go('draw.stroke',{assetId:asset.id,layerId,...stroke})
   rendered.push(decode64((await go('render.preview',{assetId:asset.id,layerId})).data))
  }
  const raw=bytes((await go('render.preview',{assetId:asset.id})).data),source=decode(raw),truth=s.parts.map(()=>bitmap(s.w,s.h)),protectedMask=bitmap(s.w,s.h)
  const inProtected=(x,y)=>s.protect.some(p=>x>=p.x&&x<p.x+p.width&&y>=p.y&&y<p.y+p.height)
  const inExcluded=(x,y)=>s.excluded.some(p=>p.x===x&&p.y===y)
  const materialFull=s.parts.map(()=>0),materialBlocked=s.parts.map(()=>0),unknownSwatchPixels=s.parts.map(()=>0)
  for(let i=0;i<s.w*s.h;i++){
   const x=i%s.w,y=Math.floor(i/s.w),at=i*4
   if(inProtected(x,y)||inExcluded(x,y))protectedMask.data.writeUInt32BE(0xffffffff,at)
   if(source.data[at+3]!==255)continue
   const owner=rendered.findLastIndex(l=>l.data[at+3]),rgb=hex(source.data.subarray(at,at+4))
   for(const [k,p] of s.parts.entries()){
    if(!p.colors.includes(rgb))continue
    if(s.layers[owner].role===p.role){
     materialFull[k]++
     if(inProtected(x,y)||inExcluded(x,y))materialBlocked[k]++
     else truth[k].data.writeUInt32BE(0xffffffff,at)
    }else unknownSwatchPixels[k]++
   }
  }
  for(const [i,p] of s.parts.entries())for(const [x,y] of [p.seed,...p.review])assert.equal(truth[i].data[(y*s.w+x)*4+3],255,s.slug+' '+p.role+' guide ['+x+','+y+'] must be an eligible known authored target')
  const save=(filename,data)=>writeFileSync(join(OUT,s.slug+'-'+filename),data)
  save('source.png',raw);save('protected-and-excluded.png',png(protectedMask))
  for(const [j,t] of truth.entries())save('truth-'+j+'.png',png(t))
  const archive=bytes((await go('editable_asset.export',{assetId:asset.id})).data)
  save('source.sfasset.zip',archive)
  rows.push({slug:s.slug,dimensions:[s.w,s.h],sourceSha256:sha(raw),archiveSha256:sha(archive),
    parts:s.parts.map(({name,seed,review,colors})=>({name,seeds:[{x:seed[0],y:seed[1]}],allowedColors:[...colors,ink],reviewPoints:review.map(([x,y])=>({x,y}))})),
    protected:s.protect,excluded:s.excluded,materialFull,materialBlocked,unknownSwatchPixels,
    truthPixels:truth.map(t=>t.data.filter((a,i)=>i%4===3&&a===255).length),artisticScore:null})
 }
 const manifest=JSON.stringify({scope:stress?'Independent intentional seed-ceiling stress; not included in the six frozen diagnostic families.':'Original diagnostic native sprite families generated using public SpriteForge drawing SDK. Manual seed/review points fixed in geometry spec, source truth from layer ownership and explicit authored material colors; no arbitrary semantic recognition.',rows},null,2)+'\n'
 writeFileSync(join(OUT,'frozen-fixtures.json'),manifest)
 console.log('Frozen '+rows.length+' diagnostic families; SHA256 '+sha(manifest))
}finally{app.close()}
