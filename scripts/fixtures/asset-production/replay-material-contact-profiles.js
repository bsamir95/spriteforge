import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit} from '../../../core/raster.js'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
// Native authored material pair A/B: all geometry, map IDs and source textures fixed.
const app=studio({database:':memory:'}), call=async (t,o)=>(await app.call(t,o)).result
const out=process.argv[2]??'output/pilot12-contacts';await mkdir(out,{recursive:true})
const root='sample/asset-production-pro/pilot11-quiet-materials'
const read=async n=>(await readFile(root+'/quiet-'+n+'.png')).toString('base64')
const grid=Array.from({length:18},(_,y)=>Array.from({length:26},(_,x)=>{
 const p=Math.abs(y-(8+3*Math.sin(x*.23)))<2.4, arm=x>9&&x<14&&y>=2&&y<=10, island=(x-21)**2+(y-13)**2<7,
 pond=x>=3&&x<=6&&y>=12&&y<=15
 return p||arm||island||pond?'1':'0'
}).join(''))
for(const [fg,bg,fcolor,bcolor] of [['stone','gravel','#777E70','#B7AA92'],['soil','sand','#826B54','#CDB593']]){
 const baseTiles={foregroundPng:await read(fg+'-a'),foregroundVariantPngs:[await read(fg+'-b')],backgroundPng:await read(bg+'-a'),backgroundVariantPngs:[await read(bg+'-b')],variants:true}
 const legacy={mode:'organic',strength:2,seed:97}
 const before=await call('tileset.preview',{baseTiles:{...baseTiles,boundary:legacy},grid})
 const pieces=[]
 for(const density of ['sparse','balanced']){
  const boundary={...legacy,contactProfile:{light:'nw',density,foreground:{color:fcolor,facing:'shadow'},background:{color:bcolor,facing:'light'}}}
  const after=await call('tileset.preview',{baseTiles:{...baseTiles,boundary},grid})
  const A=decode(Buffer.from(before.data,'base64')),B=decode(Buffer.from(after.data,'base64'));let changed=0
  for(let i=0;i<A.data.length;i+=4)if(A.data.readUInt32BE(i)!==B.data.readUInt32BE(i))changed++
  console.log(fg,bg,density,changed,after.validation.seams,after.map.cells.length)
  await writeFile(out+'/'+fg+'-'+bg+'-before.png',png(A));await writeFile(out+'/'+fg+'-'+bg+'-'+density+'.png',png(B))
  const board=bitmap(A.w*2+8,A.h);blit(board,A);blit(board,B,A.w+8);await writeFile(out+'/'+fg+'-'+bg+'-'+density+'-ab.png',png(board))
  pieces.push({density,boundary,changed,seams:after.validation.seams})
  if(density==='balanced'){
    const saved=await call('tileset.save',{baseTiles:{...baseTiles,boundary},grid})
    const zip=await call('tileset.export',{assetId:saved.assetId})
    await writeFile(out+'/'+fg+'-'+bg+'-tileset.zip',Buffer.from(zip.data,'base64'))
    const imported=await call('tileset.import',{data:zip.data})
    if((await call('tileset.preview',{assetId:imported.assetId})).data!==after.data)throw Error('roundtrip')
  }
 }
 await writeFile(out+'/'+fg+'-'+bg+'-meta.json',JSON.stringify({grid,pieces},null,2))
}
app.close()
