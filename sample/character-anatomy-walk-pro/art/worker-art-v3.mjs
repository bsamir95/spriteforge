import {studio} from '../../../sdk.js'
import {bitmap,png,decode,blit,resize,bounds} from '../../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,dir),b)
const old=new URL('../../character-animation-original-pro/art/',dir)
const oldProof=JSON.parse(readFileSync(new URL('proof.json',old)))
export const palette=oldProof.palette
const mirror=([x,y,rows])=>[32-x-Math.max(...rows.map(s=>s.length)),y,rows.map(s=>s.padEnd(Math.max(...rows.map(s=>s.length)),'.').split('').reverse().join(''))]
const down={
 Face:[12,7,['.ddddddd.','dppppppkd','dpqppppkd','dpqdpdpbd','dpqppppbd','.dppkppd.','..dkkkd..','...ddd...']],
 Hair:[11,6,['..hhhhhh...','.dhbbbbhhd.','dhbbhbbhhhd','dhh.....hhd','dh.......hd']],
 Hood:[10,3,['....ddddd....','...dbbbbhd...','..dbkkbbhhd..','.dbkkbbbhhhd.','dbbbbhhhhhhhd','.ddddddddddd.']],
 Tunic:[10,14,['..dddddddddd..','.dmmlvllmmmgd.','.dmlllllmmmgd.','.dmmllllllllgd','.dmmlmmmmmmgd.','.dsssbbybssgd.','..dddddddddd..']],
 Backpack:[17,15,['..ddd.','.dhkhd','dhbbhd','dhbyhd','dhhhhd','.dddd.']],
}
const up={
 Face:[12,7,['.ddddddd.','dhhhhhhhd','dhbbhhbhd','dhbkhhbhd','dhbhhhbhd','.dhhbhhd.','..dhhhd..','...ddd...']],
 Hair:[11,6,['..hhhhhh...','.dhbbhhhhd.','dhbbhhhhhhd','dhhbbbhhhhd','dhhhhhhbhhd','.dhhhhhhd..','..dddddd...']],
 Hood:[10,3,['....ddddd....','...dbbbbhd...','..dbkkhbhhd..','.dbkbbhhbhhd.','dbbbbhhhhhhhd','.ddddddddddd.']],
 Tunic:[10,14,['..dddddddddd..','.dmmlvllmmmgd.','.dmlllllmmmgd.','.dmmlllllmmgd.','.dmmlmmmmmmgd.','.dsssbbybssgd.','..dddddddddd..']],
 Backpack:[12,15,['.dddd.','dhkkhd','dhbbhd','dhbyhd','dhhhhd','.dddd.']]
}
const right={
 Face:[12,7,['..ddddddd..','.dhhhpppkd.','dhhbpqppkd.','dhhbppdpdd.','dhhbppppppd','dhhbpkkkdd.','.dhhpkpd...','..ddkkd....','...ddd.....']],
 Hair:[12,6,['..hhhhh....','.dhbbbhhd..','dhbbhhhhh..','dhbh.......','dhh........','.dh........']],
 Hood:[10,3,['....dddd.....','...dbbbhd....','..dbkkbhhd...','.dbkkbbhhhd..','dbbbbhhhhhhdd','.dddddddddddd']],
 Tunic:[11,14,['..ddddddd..','.dmmlvllgd.','dmmllllmmgd','dmmlmmlmmgd','dmmmlmmmggd','dsssbbbyssd','.dddddddd..']],
 Backpack:[9,15,['.ddd.','dhkkd','dhbhd','dhbhd','dhhhd','.ddd.']]
}
const left=Object.fromEntries(Object.entries(right).map(([k,v])=>[k,mirror(v)]))
export const coords={
 down:{head:[16,13],torso:[16,16],far:{hip:[13,20],knee:[13,24],ankle:[13,27],shoulder:[11,16],elbow:[10,20],hand:[10,23]},near:{hip:[19,20],knee:[19,24],ankle:[19,27],shoulder:[21,16],elbow:[22,20],hand:[22,23]}},
 up:{head:[16,13],torso:[16,16],far:{hip:[19,20],knee:[19,24],ankle:[19,27],shoulder:[21,16],elbow:[22,20],hand:[22,23]},near:{hip:[13,20],knee:[13,24],ankle:[13,27],shoulder:[11,16],elbow:[10,20],hand:[10,23]}},
 right:{head:[16,13],torso:[16,16],far:{hip:[17,20],knee:[18,23],ankle:[19,26],shoulder:[19,16],elbow:[20,19],hand:[21,22]},near:{hip:[15,20],knee:[15,24],ankle:[14,27],shoulder:[14,16],elbow:[13,20],hand:[13,23]}},
 left:{head:[15,13],torso:[15,16],far:{hip:[14,20],knee:[13,23],ankle:[12,26],shoulder:[12,16],elbow:[11,19],hand:[10,22]},near:{hip:[16,20],knee:[16,24],ankle:[17,27],shoulder:[17,16],elbow:[18,20],hand:[18,23]}}
}
export const orders={
 down:['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper sleeve','Far forearm','Far glove','Near upper sleeve','Near forearm','Near glove','Tunic','Backpack','Face','Hair','Hood','Watering can'],
 up:['Far thigh','Far shin','Far boot','Near thigh','Near shin','Near boot','Far upper sleeve','Far forearm','Far glove','Near upper sleeve','Near forearm','Near glove','Tunic','Backpack','Face','Hair','Hood','Watering can'],
 right:['Far thigh','Far shin','Far boot','Far upper sleeve','Far forearm','Far glove','Near thigh','Near shin','Near boot','Tunic','Backpack','Face','Hair','Hood','Near upper sleeve','Near forearm','Near glove','Watering can'],
 left:['Far thigh','Far shin','Far boot','Far upper sleeve','Far forearm','Far glove','Near thigh','Near shin','Near boot','Tunic','Backpack','Face','Hair','Hood','Near upper sleeve','Near forearm','Near glove','Watering can']
}
// Native hand-authored rows contain no resampling; separate thigh/shin/boot,
// sleeve/forearm/glove preserve material edits and individual rig bindings.
function limbs(c,d,s){
 const near=s==='near',p=near?'f':'e',q=near?'e':'s',u=near?'l':'m',v=near?'m':'g'
 const [hx,hy]=c.hip,[kx,ky]=c.knee,[ax,ay]=c.ankle,[sx,sy]=c.shoulder,[ex,ey]=c.elbow,[wx,wy]=c.hand;
 const cap=near?'p':'k',light=near?'k':'b';
 let boot=[ax-2,ay-1,['.ddd.','d'+light+'hhd','dshhd','.dddd']]
 if(d==='right')boot=[ax-2,ay-1,['.ddd..','d'+light+'hhd.','dshhb d'.replace(' ',''),'.ddddd']]
 if(d==='left')boot=mirror([31-ax-2,ay-1,['.ddd..','d'+light+'hhd.','dshhbd','.ddddd']])
 return {
  thigh:[hx-2,hy-1,['.ddd.','d'+p+p+q+'d','d'+p+p+q+'d','d'+p+q+q+'d','.'+p+q+q+'.']],
  shin:[kx-2,ky-1,['.ddd.','d'+p+p+q+'d','d'+p+q+q+'d','.'+p+q+q+'.']],
  boot,
  'upper sleeve':[sx-2,sy-1,['.dd.','d'+u+v+'d','d'+u+v+'d','d'+v+v+'d','.'+v+v+'.']],
  forearm:[ex-2,ey-1,['.'+v+v+'.','d'+v+v+'d','d'+cap+light+'d','.'+cap+light+'.']],
  glove:[wx-1,wy-1,['.d.','d'+cap+'d','d'+light+'d','.d.']]
 }
}
export function artSpecs(d){
 const a={...({down,up,right,left}[d])}
 for(const s of ['far','near'])for(const [part,spec] of Object.entries(limbs(coords[d][s],d,s)))a[s[0].toUpperCase()+s.slice(1)+' '+part]=spec
 // Can is separate and hidden on neutral; handle continuous with main body, spout
 // intentionally one-pixel stair connected on 4-neighbour grid.
 const can=[15,20,['.ddd.....','.d.td....','dtemddd..','dtetmddd.','dtetmdddd','dmmggd...','.ddddd...']]
 a['Watering can']=d==='left'?mirror(can):d==='right'?can:[14,20,['.ddd....','.d.td...','dtemddd.','dtetmddd','dtetmdd.','dmmggd..','.ddddd..']]
 return a
}
async function paint(go,assetId,layerId,[x,y,rows]){for(const [dy,row] of rows.entries())for(let i=0;i<row.length;){let j=i+1;while(j<row.length&&row[j]===row[i])j++;if(row[i]!=='.'){assert.ok(palette[row[i]],row[i]);await go('draw.stroke',{assetId,layerId,kind:'pencil',points:[[x+i,y+dy],[x+j-1,y+dy]],color:palette[row[i]]})}i=j}}
const sha=b=>createHash('sha256').update(b).digest('hex')
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.import_file',{data:readFileSync(new URL('worker-original.spriteforge',old)).toString('base64')})).result.id
 const go=async(t,o={})=>(await app.call(t,{projectId,...o})).result
 const assets={},metrics={},pivots={}
 const compare=bitmap(4*40,72),bg=[222,216,194,255]
 for(let i=0;i<compare.data.length;i+=4)compare.data.set(bg,i)
 for(const [idx,d] of Object.keys(coords).entries()){
  const a=(await go('asset.create',{name:'Orchard hand V3 '+d,width:32,height:32,category:'Characters'})).asset,assetId=a.id
  const spec=artSpecs(d),layers={}
  for(const [i,name]of orders[d].entries()){
   const layerId=i===0?a.layers[0].id:(await go('layer.create',{assetId,name})).layerId
   if(i===0)await go('layer.update',{assetId,layerId,patch:{name}})
   layers[name]=layerId
   await paint(go,assetId,layerId,spec[name])
   if(name==='Watering can')await go('layer.update',{assetId,layerId,patch:{visible:false}})
  }
  const bytes=Buffer.from((await go('render.preview',{assetId})).data,'base64'),im=decode(bytes)
  put(d+'.png',bytes);put(d+'.sfasset.zip',Buffer.from((await go('editable_asset.export',{assetId})).data,'base64'))
  blit(compare,decode(readFileSync(new URL(d+'.png',old))),idx*40+4,1)
  blit(compare,im,idx*40+4,38)
  const ownership=Array(1024).fill(null),composite=bitmap(32,32)
  for(const name of orders[d]){if(name==='Watering can')continue;const r=decode(Buffer.from((await go('render.preview',{assetId,layerId:layers[name]})).data,'base64'));for(let p=0;p<1024;p++)if(r.data[p*4+3])ownership[p]=name;blit(composite,r,0,0)}
  assert.deepEqual(composite.data,im.data)
  const visible=Object.fromEntries(orders[d].map(n=>[n,ownership.filter(p=>p===n).length]))
  const c=coords[d],p={'Tunic':c.torso,'Backpack':c.torso,'Face':c.head,'Hair':c.head,'Hood':c.head,'Watering can':d==='left'?[14,21]:d==='right'?[17,21]:[16,21]}
  for(const s of ['far','near'])for(const [name,j]of [['thigh','hip'],['shin','knee'],['boot','ankle'],['upper sleeve','shoulder'],['forearm','elbow'],['glove','hand']])p[s[0].toUpperCase()+s.slice(1)+' '+name]=c[s][j]
  assets[d]=assetId;pivots[d]=p;metrics[d]={bounds:bounds(im),sha256:sha(bytes),layers:orders[d],visible,opaque:ownership.filter(Boolean).length}
 }
 put('worker-comparison-1x.png',png(compare));put('worker-comparison-4x.png',png(resize(compare,compare.w*4,compare.h*4)))
 put('worker-original.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 const proof={assets,metrics,pivots,coords,palette,version:'V3 neutral original native edits; old V2 untouched'}
 put('proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify(metrics))
}finally{app.close()}
